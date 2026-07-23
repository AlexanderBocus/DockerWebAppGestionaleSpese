from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, Field, field_validator


class SavingsGoalCreate(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    category_id: int
    target_amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    target_date: date | None = None

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Il nome del progetto di risparmio è obbligatorio.")
        return stripped


class SavingsGoalUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=150)
    category_id: int | None = None
    # Vedi nota in schemas/transaction.py: niente max_digits/decimal_places
    # su Optional[Decimal] (bug pydantic 2.7).
    target_amount: Decimal | None = Field(default=None, gt=0)
    target_date: date | None = None
    status: str | None = None

    @field_validator("status")
    @classmethod
    def validate_status(cls, value: str | None) -> str | None:
        if value is None:
            return value
        if value not in ("active", "completed", "cancelled"):
            raise ValueError("status deve essere uno tra active, completed, cancelled.")
        return value


class SavingsGoalOut(BaseModel):
    id: int
    user_id: int
    category_id: int
    name: str
    target_amount: Decimal
    current_amount: Decimal
    target_date: date | None
    status: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ContributionCreate(BaseModel):
    amount: Decimal = Field(max_digits=12, decimal_places=2)
    contribution_date: date
    note: str | None = Field(default=None, max_length=255)

    @field_validator("amount")
    @classmethod
    def amount_nonzero(cls, value: Decimal) -> Decimal:
        if value == 0:
            raise ValueError("L'importo del contributo non può essere zero.")
        return value

    @field_validator("note")
    @classmethod
    def strip_note(cls, value: str | None) -> str | None:
        if value is None:
            return value
        stripped = value.strip()
        return stripped or None


class ContributionOut(BaseModel):
    id: int
    savings_goal_id: int
    amount: Decimal
    contribution_date: date
    note: str | None
    created_at: datetime

    model_config = {"from_attributes": True}
