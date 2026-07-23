from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from app.models.category import CATEGORY_TYPES


class CategoryCreate(BaseModel):
    type: str
    name: str = Field(min_length=1, max_length=100)
    icon: str | None = Field(default=None, max_length=50)
    color: str | None = Field(default=None, max_length=20)

    @field_validator("type")
    @classmethod
    def validate_type(cls, value: str) -> str:
        if value not in CATEGORY_TYPES:
            raise ValueError(f"type deve essere uno tra {', '.join(CATEGORY_TYPES)}.")
        return value

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Il nome della categoria è obbligatorio.")
        return stripped


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=100)
    icon: str | None = Field(default=None, max_length=50)
    color: str | None = Field(default=None, max_length=20)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str | None) -> str | None:
        if value is None:
            return value
        stripped = value.strip()
        if not stripped:
            raise ValueError("Il nome della categoria non può essere vuoto.")
        return stripped


class CategoryOut(BaseModel):
    id: int
    type: str
    name: str
    icon: str | None
    color: str | None
    is_default: bool
    user_id: int | None
    created_at: datetime

    model_config = {"from_attributes": True}
