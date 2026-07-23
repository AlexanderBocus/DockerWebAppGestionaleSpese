from decimal import Decimal

from pydantic import BaseModel


class SummaryOut(BaseModel):
    income_total: Decimal
    expense_total: Decimal
    balance: Decimal
    period: str


class ByCategoryOut(BaseModel):
    category_id: int
    category_name: str
    total: Decimal
    percentage: float


class TrendOut(BaseModel):
    bucket: str
    income_total: Decimal
    expense_total: Decimal


class SavingsProgressOut(BaseModel):
    savings_goal_id: int
    name: str
    target_amount: Decimal
    current_amount: Decimal
    progress_pct: float


# ---------------------------------------------------------------------
# Insights (dashboard avanzata)
# ---------------------------------------------------------------------
class MonthTotals(BaseModel):
    income: Decimal
    expense: Decimal
    balance: Decimal


class MonthComparison(BaseModel):
    current: MonthTotals
    previous: MonthTotals
    # None quando il mese precedente ha totale 0 (variazione % non definibile).
    income_delta_pct: float | None
    expense_delta_pct: float | None
    balance_delta: Decimal


class ProjectionOut(BaseModel):
    expense_so_far: Decimal
    # Proiezione lineare di fine mese basata sul ritmo di spesa corrente.
    expense_projected: Decimal
    days_elapsed: int
    days_in_month: int


class NetBalancePoint(BaseModel):
    month: str  # YYYY-MM
    net: Decimal  # income - expense del mese
    cumulative: Decimal  # saldo netto cumulato fino a fine mese


class InsightsOut(BaseModel):
    month: str
    comparison: MonthComparison
    projection: ProjectionOut
    net_balance_trend: list[NetBalancePoint]
    top_expense_categories: list[ByCategoryOut]
