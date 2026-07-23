from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.stats import ByCategoryOut, InsightsOut, SavingsProgressOut, SummaryOut, TrendOut
from app.services import stats_service

router = APIRouter(prefix="/api/stats", tags=["stats"])


@router.get("/summary", response_model=SummaryOut)
def summary(
    period: str = Query(default="month", description="month|year"),
    date: str = Query(..., description="YYYY-MM (period=month) o YYYY (period=year)"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SummaryOut:
    return stats_service.get_summary(db, current_user, period, date)


@router.get("/by-category", response_model=list[ByCategoryOut])
def by_category(
    type: str = Query(..., description="income|expense"),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ByCategoryOut]:
    return stats_service.get_by_category(db, current_user, type, start_date, end_date)


@router.get("/trend", response_model=list[TrendOut])
def trend(
    granularity: str = Query(default="month", description="day|week|month"),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[TrendOut]:
    return stats_service.get_trend(db, current_user, granularity, start_date, end_date)


@router.get("/savings-progress", response_model=list[SavingsProgressOut])
def savings_progress(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SavingsProgressOut]:
    return stats_service.get_savings_progress(db, current_user)


@router.get("/insights", response_model=InsightsOut)
def insights(
    month: str | None = Query(default=None, description="Mese YYYY-MM (default: mese corrente)."),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InsightsOut:
    return stats_service.get_insights(db, current_user, month)
