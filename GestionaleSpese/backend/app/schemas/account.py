from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field, field_validator

from app.models.account import ACCOUNT_TYPES


class AccountCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    type: str = "cash"
    initial_balance: Decimal = Field(default=Decimal("0"), max_digits=12, decimal_places=2)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Il nome del conto è obbligatorio.")
        return stripped

    @field_validator("type")
    @classmethod
    def validate_type(cls, value: str) -> str:
        if value not in ACCOUNT_TYPES:
            raise ValueError(f"type deve essere uno tra {', '.join(ACCOUNT_TYPES)}.")
        return value


class AccountUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=100)
    type: str | None = None
    # Vedi nota in schemas/transaction.py: niente max_digits/decimal_places
    # su Optional[Decimal] (bug pydantic 2.7).
    initial_balance: Decimal | None = None

    @field_validator("type")
    @classmethod
    def validate_type(cls, value: str | None) -> str | None:
        if value is None:
            return value
        if value not in ACCOUNT_TYPES:
            raise ValueError(f"type deve essere uno tra {', '.join(ACCOUNT_TYPES)}.")
        return value


class AccountOut(BaseModel):
    id: int
    user_id: int
    name: str
    type: str
    initial_balance: Decimal
    is_default: bool
    # Saldo calcolato: initial_balance + entrate - uscite del conto.
    balance: Decimal
    created_at: datetime
    updated_at: datetime
