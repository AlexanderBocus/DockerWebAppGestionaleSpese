from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, Field, field_validator

from app.models.recurring import RECURRING_FREQUENCIES


class RecurringPaymentCreate(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    category_id: int
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    frequency: str
    start_date: date
    end_date: date | None = None
    reminder_days: int = Field(default=0, ge=0, le=365)
    # Obiettivo di risparmio da alimentare a ogni pagamento (opzionale).
    savings_goal_id: int | None = None

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Il nome del pagamento ricorrente è obbligatorio.")
        return stripped

    @field_validator("frequency")
    @classmethod
    def validate_frequency(cls, value: str) -> str:
        if value not in RECURRING_FREQUENCIES:
            raise ValueError(f"frequency deve essere una tra {', '.join(RECURRING_FREQUENCIES)}.")
        return value


class RecurringPaymentUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=150)
    category_id: int | None = None
    # Vedi nota in schemas/transaction.py: niente max_digits/decimal_places
    # su Optional[Decimal] (bug pydantic 2.7).
    amount: Decimal | None = Field(default=None, gt=0)
    frequency: str | None = None
    end_date: date | None = None
    reminder_days: int | None = Field(default=None, ge=0, le=365)
    is_active: bool | None = None
    # Nota: None significa "non modificare"; per SCOLLEGARE un obiettivo si
    # usa il sentinel 0 (gestito nel service), dato che None è già usato per
    # "campo assente" da model_dump(exclude_unset=True).
    savings_goal_id: int | None = None

    @field_validator("frequency")
    @classmethod
    def validate_frequency(cls, value: str | None) -> str | None:
        if value is None:
            return value
        if value not in RECURRING_FREQUENCIES:
            raise ValueError(f"frequency deve essere una tra {', '.join(RECURRING_FREQUENCIES)}.")
        return value


class RecurringPaymentOut(BaseModel):
    id: int
    user_id: int
    category_id: int
    name: str
    amount: Decimal
    frequency: str
    start_date: date
    next_due_date: date
    end_date: date | None
    is_active: bool
    reminder_days: int
    savings_goal_id: int | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class MarkPaidRequest(BaseModel):
    paid_date: date


class ExecutionOut(BaseModel):
    id: int
    recurring_payment_id: int
    transaction_id: int | None
    due_date: date
    paid_date: date | None
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}
