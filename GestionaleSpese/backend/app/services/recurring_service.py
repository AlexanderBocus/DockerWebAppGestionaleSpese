from __future__ import annotations

from datetime import date

from dateutil.relativedelta import relativedelta
from fastapi import status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.category import Category
from app.models.recurring import RecurringPayment, RecurringPaymentExecution
from app.models.savings import SavingsContribution, SavingsGoal
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.recurring import MarkPaidRequest, RecurringPaymentCreate, RecurringPaymentUpdate
from app.services.account_service import get_or_create_default_account
from app.services.category_service import validate_category_for_use

_NOT_FOUND = AppError(status_code=status.HTTP_404_NOT_FOUND, detail="Pagamento ricorrente non trovato.")


def _validate_savings_goal(db: Session, user: User, goal_id: int) -> None:
    """Verifica che l'obiettivo di risparmio da collegare esista e sia dell'utente."""
    goal = db.get(SavingsGoal, goal_id)
    if goal is None or goal.user_id != user.id:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Obiettivo di risparmio non valido.",
            field_errors={"savings_goal_id": "Obiettivo di risparmio non trovato."},
        )


def _get_expense_category_for_execution(db: Session) -> int:
    """BUG REALE (trovato testando contro MariaDB reale, non SQLite):
    `recurring_payments.category_id` è vincolato dal trigger DB
    `trg_recurring_payments_category_before_insert/update` ad avere
    `category.type = 'recurring'` (vedi database/schema.sql). La
    Transaction generata da `mark_paid` deve però avere `type = 'expense'`
    e, per il trigger gemello `trg_transactions_category_before_insert`,
    una categoria con `type = 'expense'`. Usare `recurring.category_id`
    direttamente (come faceva il codice originale) viola SEMPRE questo
    secondo vincolo: ogni chiamata a mark-paid falliva con 400 "categoria
    non coerente" contro un DB reale (mai osservato nei test backend
    perché eseguiti su SQLite in-memory, che non applica i trigger).
    Lo schema condiviso non prevede un campo per mappare esplicitamente
    un pagamento ricorrente alla sua categoria di spesa reale: in attesa
    di un campo dedicato (es. `expense_category_id` su
    `recurring_payments`, da riconciliare con Database Manager/Frontend),
    usiamo come fallback la categoria di spesa predefinita "Altro"
    (garantita da `database/seed_categories.sql`).
    """
    category = db.scalar(
        select(Category).where(
            Category.type == "expense",
            Category.is_default.is_(True),
            Category.user_id.is_(None),
            Category.name == "Altro",
        )
    )
    if category is None:
        raise AppError(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Categoria di spesa predefinita 'Altro' mancante: impossibile registrare il pagamento.",
        )
    return category.id


def _advance_due_date(current: date, frequency: str) -> date:
    if frequency == "weekly":
        return current + relativedelta(weeks=1)
    if frequency == "monthly":
        return current + relativedelta(months=1)
    if frequency == "yearly":
        return current + relativedelta(years=1)
    # ASSUNZIONE/DEVIAZIONE: lo schema condiviso (PROJECT_BRIEF.md /
    # database/schema.sql) definisce frequency = 'custom' come valore
    # ammesso ma NON fornisce un campo per l'intervallo (es.
    # `custom_interval_days`), quindi non c'è modo di calcolare
    # deterministicamente il prossimo next_due_date per 'custom' dal solo
    # DB. In assenza di questo dato, si applica un fallback mensile (30
    # giorni) e l'utente può correggere manualmente `next_due_date`/
    # `end_date` via PUT. Da riconciliare con Database Manager/Frontend
    # se serve un intervallo esplicito per i pagamenti 'custom'.
    return current + relativedelta(days=30)


def list_recurring_payments(db: Session, user: User) -> list[RecurringPayment]:
    stmt = (
        select(RecurringPayment)
        .where(RecurringPayment.user_id == user.id)
        .order_by(RecurringPayment.next_due_date)
    )
    return list(db.scalars(stmt).all())


def get_owned_recurring(db: Session, user: User, recurring_id: int) -> RecurringPayment:
    recurring = db.get(RecurringPayment, recurring_id)
    if recurring is None or recurring.user_id != user.id:
        raise _NOT_FOUND
    return recurring


def create_recurring_payment(db: Session, user: User, payload: RecurringPaymentCreate) -> RecurringPayment:
    validate_category_for_use(db, user, payload.category_id, "recurring")
    if payload.end_date is not None and payload.end_date < payload.start_date:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dati non validi.",
            field_errors={"end_date": "end_date non può precedere start_date."},
        )
    if payload.savings_goal_id is not None:
        _validate_savings_goal(db, user, payload.savings_goal_id)
    recurring = RecurringPayment(
        user_id=user.id,
        category_id=payload.category_id,
        name=payload.name,
        amount=payload.amount,
        frequency=payload.frequency,
        start_date=payload.start_date,
        next_due_date=payload.start_date,
        end_date=payload.end_date,
        reminder_days=payload.reminder_days,
        savings_goal_id=payload.savings_goal_id,
        is_active=True,
    )
    db.add(recurring)
    db.commit()
    db.refresh(recurring)
    return recurring


def update_recurring_payment(
    db: Session, user: User, recurring_id: int, payload: RecurringPaymentUpdate
) -> RecurringPayment:
    recurring = get_owned_recurring(db, user, recurring_id)
    data = payload.model_dump(exclude_unset=True)
    if "category_id" in data:
        validate_category_for_use(db, user, data["category_id"], "recurring")
    if "savings_goal_id" in data:
        # Sentinel 0 = scollega l'obiettivo; valore positivo = collega (validato).
        goal_id = data["savings_goal_id"]
        if goal_id in (0, None):
            data["savings_goal_id"] = None
        else:
            _validate_savings_goal(db, user, goal_id)
    for field, value in data.items():
        setattr(recurring, field, value)
    db.add(recurring)
    db.commit()
    db.refresh(recurring)
    return recurring


def delete_recurring_payment(db: Session, user: User, recurring_id: int) -> None:
    recurring = get_owned_recurring(db, user, recurring_id)
    db.delete(recurring)
    db.commit()


def list_executions(db: Session, user: User, recurring_id: int) -> list[RecurringPaymentExecution]:
    recurring = get_owned_recurring(db, user, recurring_id)
    stmt = (
        select(RecurringPaymentExecution)
        .where(RecurringPaymentExecution.recurring_payment_id == recurring.id)
        .order_by(RecurringPaymentExecution.due_date.desc())
    )
    return list(db.scalars(stmt).all())


def mark_paid(db: Session, user: User, recurring_id: int, payload: MarkPaidRequest) -> RecurringPaymentExecution:
    recurring = get_owned_recurring(db, user, recurring_id)
    if not recurring.is_active:
        raise AppError(status_code=status.HTTP_400_BAD_REQUEST, detail="Il pagamento ricorrente non è attivo.")

    due_date = recurring.next_due_date
    execution = db.scalar(
        select(RecurringPaymentExecution).where(
            RecurringPaymentExecution.recurring_payment_id == recurring.id,
            RecurringPaymentExecution.due_date == due_date,
        )
    )
    if execution is None:
        execution = RecurringPaymentExecution(
            recurring_payment_id=recurring.id,
            due_date=due_date,
            status="pending",
        )
        db.add(execution)
        db.flush()
    elif execution.status == "paid":
        raise AppError(status_code=status.HTTP_400_BAD_REQUEST, detail="Questa scadenza risulta già pagata.")

    transaction = Transaction(
        user_id=user.id,
        category_id=_get_expense_category_for_execution(db),
        account_id=get_or_create_default_account(db, user).id,
        type="expense",
        amount=recurring.amount,
        description=recurring.name,
        transaction_date=payload.paid_date,
    )
    db.add(transaction)
    db.flush()

    execution.transaction_id = transaction.id
    execution.status = "paid"
    execution.paid_date = payload.paid_date

    # Contributo automatico all'obiettivo di risparmio collegato (se presente):
    # stesso importo del pagamento, registrato nella stessa transazione DB per
    # garantire atomicità. Il lock FOR UPDATE evita race su current_amount.
    if recurring.savings_goal_id is not None:
        goal = db.execute(
            select(SavingsGoal).where(SavingsGoal.id == recurring.savings_goal_id).with_for_update()
        ).scalar_one_or_none()
        if goal is not None and goal.user_id == user.id:
            contribution = SavingsContribution(
                savings_goal_id=goal.id,
                amount=recurring.amount,
                contribution_date=payload.paid_date,
                note=f"Versamento automatico: {recurring.name}",
            )
            goal.current_amount = goal.current_amount + recurring.amount
            db.add_all([contribution, goal])

    next_due = _advance_due_date(recurring.next_due_date, recurring.frequency)
    recurring.next_due_date = next_due
    if recurring.end_date is not None and next_due > recurring.end_date:
        recurring.is_active = False

    db.add_all([execution, recurring])
    db.commit()
    db.refresh(execution)
    return execution
