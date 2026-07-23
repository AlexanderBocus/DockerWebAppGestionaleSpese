from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class BudgetCreate(BaseModel):
    category_id: int
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)


class BudgetUpdate(BaseModel):
    # Solo l'importo è modificabile: per cambiare categoria si elimina e
    # ricrea (il vincolo unique (user, category) rende l'operazione chiara).
    # Vedi nota in schemas/transaction.py: niente max_digits/decimal_places
    # su Optional[Decimal] (bug pydantic 2.7).
    amount: Decimal | None = Field(default=None, gt=0)


class BudgetOut(BaseModel):
    id: int
    user_id: int
    category_id: int
    category_name: str
    category_icon: str | None
    category_color: str | None
    amount: Decimal
    spent: Decimal
    remaining: Decimal
    progress_pct: float
    # 'ok' (<80%), 'warning' (80-100%), 'over' (>100%)
    status: str
    # Mese YYYY-MM su cui è calcolato lo speso.
    month: str
    created_at: datetime
    updated_at: datetime
