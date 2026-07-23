from __future__ import annotations

import calendar
from datetime import date
from decimal import Decimal

from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.budget import Budget
from app.models.category import Category
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.budget import BudgetCreate, BudgetUpdate, BudgetOut
from app.services.category_service import validate_category_for_use

ZERO = Decimal("0.00")

_NOT_FOUND = AppError(status_code=status.HTTP_404_NOT_FOUND, detail="Budget non trovato.")


def _month_range(month: str | None) -> tuple[str, date, date]:
    """Restituisce (mese_normalizzato_YYYY-MM, primo_giorno, ultimo_giorno).

    `month` assente => mese corrente.
    """
    if month is None:
        today = date.today()
        year, mon = today.year, today.month
    else:
        try:
            parts = month.split("-")
            year = int(parts[0])
            mon = int(parts[1])
            if not (1 <= mon <= 12):
                raise ValueError
        except (IndexError, ValueError) as exc:
            raise AppError(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Dati non validi.",
                field_errors={"month": "Formato atteso YYYY-MM."},
            ) from exc
    last_day = calendar.monthrange(year, mon)[1]
    return f"{year:04d}-{mon:02d}", date(year, mon, 1), date(year, mon, last_day)


def _spent_by_category(db: Session, user: User, start: date, end: date) -> dict[int, Decimal]:
    """Speso (transazioni di tipo expense) per categoria nel periodo dato."""
    stmt = (
        select(Transaction.category_id, func.coalesce(func.sum(Transaction.amount), 0))
        .where(
            Transaction.user_id == user.id,
            Transaction.type == "expense",
            Transaction.transaction_date >= start,
            Transaction.transaction_date <= end,
        )
        .group_by(Transaction.category_id)
    )
    return {category_id: Decimal(total) for category_id, total in db.execute(stmt).all()}


def _to_out(budget: Budget, category: Category, spent: Decimal, month: str) -> BudgetOut:
    amount = budget.amount
    remaining = amount - spent
    pct = float(spent / amount * 100) if amount > 0 else 0.0
    if spent > amount:
        state = "over"
    elif pct >= 80:
        state = "warning"
    else:
        state = "ok"
    return BudgetOut(
        id=budget.id,
        user_id=budget.user_id,
        category_id=budget.category_id,
        category_name=category.name,
        category_icon=category.icon,
        category_color=category.color,
        amount=amount,
        spent=spent,
        remaining=remaining,
        progress_pct=round(pct, 2),
        status=state,
        month=month,
        created_at=budget.created_at,
        updated_at=budget.updated_at,
    )


def list_budgets(db: Session, user: User, month: str | None) -> list[BudgetOut]:
    month_key, start, end = _month_range(month)
    stmt = (
        select(Budget, Category)
        .join(Category, Category.id == Budget.category_id)
        .where(Budget.user_id == user.id)
        .order_by(Category.name)
    )
    rows = db.execute(stmt).all()
    spent_map = _spent_by_category(db, user, start, end)
    return [_to_out(budget, category, spent_map.get(budget.category_id, ZERO), month_key) for budget, category in rows]


def _get_owned_budget(db: Session, user: User, budget_id: int) -> Budget:
    budget = db.get(Budget, budget_id)
    if budget is None or budget.user_id != user.id:
        raise _NOT_FOUND
    return budget


def _build_single_out(db: Session, user: User, budget: Budget, month: str | None) -> BudgetOut:
    month_key, start, end = _month_range(month)
    category = db.get(Category, budget.category_id)
    spent = _spent_by_category(db, user, start, end).get(budget.category_id, ZERO)
    return _to_out(budget, category, spent, month_key)


def create_budget(db: Session, user: User, payload: BudgetCreate, month: str | None) -> BudgetOut:
    validate_category_for_use(db, user, payload.category_id, "expense")

    existing = db.scalar(
        select(Budget).where(Budget.user_id == user.id, Budget.category_id == payload.category_id)
    )
    if existing is not None:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            detail="Esiste già un budget per questa categoria.",
            field_errors={"category_id": "Categoria già associata a un budget: modifica quello esistente."},
        )

    budget = Budget(user_id=user.id, category_id=payload.category_id, amount=payload.amount)
    db.add(budget)
    db.commit()
    db.refresh(budget)
    return _build_single_out(db, user, budget, month)


def update_budget(db: Session, user: User, budget_id: int, payload: BudgetUpdate, month: str | None) -> BudgetOut:
    budget = _get_owned_budget(db, user, budget_id)
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(budget, field, value)
    db.add(budget)
    db.commit()
    db.refresh(budget)
    return _build_single_out(db, user, budget, month)


def delete_budget(db: Session, user: User, budget_id: int) -> None:
    budget = _get_owned_budget(db, user, budget_id)
    db.delete(budget)
    db.commit()
