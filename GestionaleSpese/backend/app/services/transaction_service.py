from __future__ import annotations

from datetime import date

from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.transaction import TransactionCreate, TransactionUpdate
from app.services.account_service import get_or_create_default_account, validate_account_for_use
from app.services.category_service import validate_category_for_use

_NOT_FOUND = AppError(status_code=status.HTTP_404_NOT_FOUND, detail="Transazione non trovata.")


def list_transactions(
    db: Session,
    user: User,
    start_date: date | None,
    end_date: date | None,
    category_id: int | None,
    type_: str | None,
    page: int,
    page_size: int,
) -> tuple[list[Transaction], int]:
    stmt = select(Transaction).where(Transaction.user_id == user.id)
    if start_date is not None:
        stmt = stmt.where(Transaction.transaction_date >= start_date)
    if end_date is not None:
        stmt = stmt.where(Transaction.transaction_date <= end_date)
    if category_id is not None:
        stmt = stmt.where(Transaction.category_id == category_id)
    if type_ and type_ != "all":
        stmt = stmt.where(Transaction.type == type_)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0

    stmt = stmt.order_by(Transaction.transaction_date.desc(), Transaction.id.desc())
    stmt = stmt.offset((page - 1) * page_size).limit(page_size)
    items = list(db.scalars(stmt).all())
    return items, total


def list_transactions_for_export(
    db: Session,
    user: User,
    start_date: date | None,
    end_date: date | None,
    category_id: int | None,
    type_: str | None,
) -> list[Transaction]:
    """Variante non paginata usata dal report PDF: gli stessi filtri di
    `GET /api/transactions`, ma restituisce tutte le righe corrispondenti.
    """
    stmt = select(Transaction).where(Transaction.user_id == user.id)
    if start_date is not None:
        stmt = stmt.where(Transaction.transaction_date >= start_date)
    if end_date is not None:
        stmt = stmt.where(Transaction.transaction_date <= end_date)
    if category_id is not None:
        stmt = stmt.where(Transaction.category_id == category_id)
    if type_ and type_ != "all":
        stmt = stmt.where(Transaction.type == type_)
    stmt = stmt.order_by(Transaction.transaction_date.asc(), Transaction.id.asc())
    return list(db.scalars(stmt).all())


def get_owned_transaction(db: Session, user: User, transaction_id: int) -> Transaction:
    transaction = db.get(Transaction, transaction_id)
    if transaction is None or transaction.user_id != user.id:
        raise _NOT_FOUND
    return transaction


def create_transaction(db: Session, user: User, payload: TransactionCreate) -> Transaction:
    validate_category_for_use(db, user, payload.category_id, payload.type)
    if payload.account_id is not None:
        validate_account_for_use(db, user, payload.account_id)
        account_id = payload.account_id
    else:
        account_id = get_or_create_default_account(db, user).id
    transaction = Transaction(
        user_id=user.id,
        category_id=payload.category_id,
        account_id=account_id,
        type=payload.type,
        amount=payload.amount,
        description=payload.description,
        transaction_date=payload.transaction_date,
    )
    db.add(transaction)
    db.commit()
    db.refresh(transaction)
    return transaction


def update_transaction(db: Session, user: User, transaction_id: int, payload: TransactionUpdate) -> Transaction:
    transaction = get_owned_transaction(db, user, transaction_id)
    data = payload.model_dump(exclude_unset=True)

    new_type = data.get("type", transaction.type)
    new_category_id = data.get("category_id", transaction.category_id)
    if "type" in data or "category_id" in data:
        validate_category_for_use(db, user, new_category_id, new_type)
    if "account_id" in data and data["account_id"] is not None:
        validate_account_for_use(db, user, data["account_id"])

    for field, value in data.items():
        setattr(transaction, field, value)
    db.add(transaction)
    db.commit()
    db.refresh(transaction)
    return transaction


def delete_transaction(db: Session, user: User, transaction_id: int) -> None:
    transaction = get_owned_transaction(db, user, transaction_id)
    receipt_path = transaction.receipt_path
    db.delete(transaction)
    db.commit()
    # Import locale: receipt_service importa questo modulo (get_owned_transaction),
    # quindi l'import a livello di modulo creerebbe un ciclo.
    from app.services import receipt_service

    receipt_service.delete_receipt_file(receipt_path)
