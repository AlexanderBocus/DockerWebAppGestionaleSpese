from __future__ import annotations

from decimal import Decimal

from fastapi import status
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.account import Account
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.account import AccountCreate, AccountOut, AccountUpdate

ZERO = Decimal("0.00")

_NOT_FOUND = AppError(status_code=status.HTTP_404_NOT_FOUND, detail="Conto non trovato.")


def get_or_create_default_account(db: Session, user: User) -> Account:
    """Restituisce il conto predefinito dell'utente, creandolo ("Contante")
    al primo utilizzo. Usato come fallback quando una transazione non
    specifica un conto.
    """
    account = db.scalar(
        select(Account).where(Account.user_id == user.id, Account.is_default.is_(True))
    )
    if account is not None:
        return account
    account = Account(user_id=user.id, name="Contante", type="cash", initial_balance=ZERO, is_default=True)
    db.add(account)
    db.commit()
    db.refresh(account)
    return account


def _balances_by_account(db: Session, user: User) -> dict[int, Decimal]:
    signed = case((Transaction.type == "income", Transaction.amount), else_=-Transaction.amount)
    stmt = (
        select(Transaction.account_id, func.coalesce(func.sum(signed), 0))
        .where(Transaction.user_id == user.id, Transaction.account_id.is_not(None))
        .group_by(Transaction.account_id)
    )
    return {account_id: Decimal(total) for account_id, total in db.execute(stmt).all()}


def _to_out(account: Account, movements: Decimal) -> AccountOut:
    return AccountOut(
        id=account.id,
        user_id=account.user_id,
        name=account.name,
        type=account.type,
        initial_balance=account.initial_balance,
        is_default=account.is_default,
        balance=account.initial_balance + movements,
        created_at=account.created_at,
        updated_at=account.updated_at,
    )


def list_accounts(db: Session, user: User) -> list[AccountOut]:
    # Garantisce che esista sempre almeno il conto predefinito.
    get_or_create_default_account(db, user)
    accounts = list(
        db.scalars(
            select(Account).where(Account.user_id == user.id).order_by(Account.is_default.desc(), Account.name)
        ).all()
    )
    balances = _balances_by_account(db, user)
    return [_to_out(a, balances.get(a.id, ZERO)) for a in accounts]


def get_owned_account(db: Session, user: User, account_id: int) -> Account:
    account = db.get(Account, account_id)
    if account is None or account.user_id != user.id:
        raise _NOT_FOUND
    return account


def validate_account_for_use(db: Session, user: User, account_id: int) -> Account:
    account = db.get(Account, account_id)
    if account is None or account.user_id != user.id:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Conto non valido.",
            field_errors={"account_id": "Conto non trovato."},
        )
    return account


def create_account(db: Session, user: User, payload: AccountCreate) -> AccountOut:
    existing = db.scalar(
        select(Account).where(Account.user_id == user.id, Account.name == payload.name)
    )
    if existing is not None:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            detail="Esiste già un conto con questo nome.",
            field_errors={"name": "Nome già in uso."},
        )
    account = Account(
        user_id=user.id,
        name=payload.name,
        type=payload.type,
        initial_balance=payload.initial_balance,
        is_default=False,
    )
    db.add(account)
    db.commit()
    db.refresh(account)
    movements = _balances_by_account(db, user).get(account.id, ZERO)
    return _to_out(account, movements)


def update_account(db: Session, user: User, account_id: int, payload: AccountUpdate) -> AccountOut:
    account = get_owned_account(db, user, account_id)
    data = payload.model_dump(exclude_unset=True)
    if "name" in data and data["name"] is not None:
        clash = db.scalar(
            select(Account).where(
                Account.user_id == user.id, Account.name == data["name"], Account.id != account.id
            )
        )
        if clash is not None:
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                detail="Esiste già un conto con questo nome.",
                field_errors={"name": "Nome già in uso."},
            )
    for field, value in data.items():
        if value is not None:
            setattr(account, field, value)
    db.add(account)
    db.commit()
    db.refresh(account)
    movements = _balances_by_account(db, user).get(account.id, ZERO)
    return _to_out(account, movements)


def delete_account(db: Session, user: User, account_id: int) -> None:
    account = get_owned_account(db, user, account_id)
    if account.is_default:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Il conto predefinito non può essere eliminato.",
        )
    # Le transazioni del conto vengono riassegnate al conto predefinito, così
    # da non perderle e rispettare il vincolo FK.
    default_account = get_or_create_default_account(db, user)
    db.query(Transaction).filter(
        Transaction.user_id == user.id, Transaction.account_id == account.id
    ).update({Transaction.account_id: default_account.id})
    db.delete(account)
    db.commit()
