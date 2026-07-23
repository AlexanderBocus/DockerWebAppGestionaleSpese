from datetime import date, datetime
from decimal import Decimal
from typing import Generic, List, TypeVar

from pydantic import BaseModel, Field, field_validator

from app.models.transaction import TRANSACTION_TYPES


class TransactionBase(BaseModel):
    type: str
    category_id: int
    # Conto di provenienza (opzionale): se assente, il backend usa il conto
    # predefinito dell'utente.
    account_id: int | None = None
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    description: str | None = Field(default=None, max_length=255)
    transaction_date: date

    @field_validator("type")
    @classmethod
    def validate_type(cls, value: str) -> str:
        if value not in TRANSACTION_TYPES:
            raise ValueError(f"type deve essere uno tra {', '.join(TRANSACTION_TYPES)}.")
        return value

    @field_validator("description")
    @classmethod
    def strip_description(cls, value: str | None) -> str | None:
        if value is None:
            return value
        stripped = value.strip()
        return stripped or None


class TransactionCreate(TransactionBase):
    pass


class TransactionUpdate(BaseModel):
    type: str | None = None
    category_id: int | None = None
    account_id: int | None = None
    # NOTA: niente max_digits/decimal_places qui (bug noto di pydantic 2.7
    # su Optional[Decimal] con più constraint combinati: "Unknown
    # constraint max_digits"). La precisione è comunque garantita dalla
    # colonna DECIMAL(12,2) lato DB; gt=0 resta enforced qui.
    amount: Decimal | None = Field(default=None, gt=0)
    description: str | None = Field(default=None, max_length=255)
    transaction_date: date | None = None

    @field_validator("type")
    @classmethod
    def validate_type(cls, value: str | None) -> str | None:
        if value is None:
            return value
        if value not in TRANSACTION_TYPES:
            raise ValueError(f"type deve essere uno tra {', '.join(TRANSACTION_TYPES)}.")
        return value


class TransactionOut(BaseModel):
    id: int
    user_id: int
    category_id: int
    account_id: int | None
    type: str
    amount: Decimal
    description: str | None
    transaction_date: date
    # Sola lettura: si valorizza tramite POST/DELETE /transactions/{id}/receipt.
    receipt_path: str | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


T = TypeVar("T")


class PaginatedResponse(BaseModel, Generic[T]):
    items: List[T]
    total: int
    page: int
    page_size: int


class TransactionListResponse(PaginatedResponse[TransactionOut]):
    pass
