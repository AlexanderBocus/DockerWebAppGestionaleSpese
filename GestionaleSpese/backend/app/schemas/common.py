from pydantic import BaseModel


class ErrorResponse(BaseModel):
    detail: str
    field_errors: dict[str, str] | None = None
