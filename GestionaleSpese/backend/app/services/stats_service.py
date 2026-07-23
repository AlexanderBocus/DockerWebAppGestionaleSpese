from __future__ import annotations

import calendar
from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal

from fastapi import status
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.category import Category
from app.models.savings import SavingsGoal
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.stats import (
    ByCategoryOut,
    InsightsOut,
    MonthComparison,
    MonthTotals,
    NetBalancePoint,
    ProjectionOut,
    SavingsProgressOut,
    SummaryOut,
    TrendOut,
)

ZERO = Decimal("0.00")


def _parse_period_range(period: str, date_str: str) -> tuple[date, date]:
    if period not in ("month", "year"):
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dati non validi.",
            field_errors={"period": "period deve essere 'month' o 'year'."},
        )
    try:
        parts = date_str.split("-")
        year = int(parts[0])
        if period == "year":
            return date(year, 1, 1), date(year, 12, 31)
        month = int(parts[1])
        last_day = calendar.monthrange(year, month)[1]
        return date(year, month, 1), date(year, month, last_day)
    except (IndexError, ValueError) as exc:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dati non validi.",
            field_errors={"date": "Formato atteso YYYY-MM (period=month) o YYYY (period=year)."},
        ) from exc


def get_summary(db: Session, user: User, period: str, date_str: str) -> SummaryOut:
    start, end = _parse_period_range(period, date_str)
    stmt = select(Transaction.type, func.coalesce(func.sum(Transaction.amount), 0)).where(
        Transaction.user_id == user.id,
        Transaction.transaction_date >= start,
        Transaction.transaction_date <= end,
    ).group_by(Transaction.type)

    totals = {"income": ZERO, "expense": ZERO}
    for type_, total in db.execute(stmt).all():
        totals[type_] = Decimal(total)

    balance = totals["income"] - totals["expense"]
    return SummaryOut(income_total=totals["income"], expense_total=totals["expense"], balance=balance, period=date_str)


def get_by_category(
    db: Session, user: User, type_: str, start_date: date | None, end_date: date | None
) -> list[ByCategoryOut]:
    if type_ not in ("income", "expense"):
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dati non validi.",
            field_errors={"type": "type deve essere 'income' o 'expense'."},
        )
    stmt = (
        select(Category.id, Category.name, func.coalesce(func.sum(Transaction.amount), 0))
        .join(Transaction, Transaction.category_id == Category.id)
        .where(Transaction.user_id == user.id, Transaction.type == type_)
    )
    if start_date is not None:
        stmt = stmt.where(Transaction.transaction_date >= start_date)
    if end_date is not None:
        stmt = stmt.where(Transaction.transaction_date <= end_date)
    stmt = stmt.group_by(Category.id, Category.name)

    rows = db.execute(stmt).all()
    grand_total = sum((Decimal(total) for _, _, total in rows), ZERO)

    result: list[ByCategoryOut] = []
    for category_id, category_name, total in rows:
        total_dec = Decimal(total)
        percentage = float(total_dec / grand_total * 100) if grand_total > 0 else 0.0
        result.append(
            ByCategoryOut(
                category_id=category_id,
                category_name=category_name,
                total=total_dec,
                percentage=round(percentage, 2),
            )
        )
    result.sort(key=lambda item: item.total, reverse=True)
    return result


def _bucket_key(transaction_date: date, granularity: str) -> str:
    if granularity == "day":
        return transaction_date.isoformat()
    if granularity == "week":
        # ASSUNZIONE: bucket settimanale = data del lunedì della settimana
        # (formato YYYY-MM-DD), scelta non esplicitata dal contratto
        # (che documenta solo il pattern generale "YYYY-MM(-DD)").
        monday = transaction_date - timedelta(days=transaction_date.weekday())
        return monday.isoformat()
    if granularity == "month":
        return f"{transaction_date.year:04d}-{transaction_date.month:02d}"
    raise AppError(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Dati non validi.",
        field_errors={"granularity": "granularity deve essere 'day', 'week' o 'month'."},
    )


def get_trend(
    db: Session, user: User, granularity: str, start_date: date | None, end_date: date | None
) -> list[TrendOut]:
    if granularity not in ("day", "week", "month"):
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dati non validi.",
            field_errors={"granularity": "granularity deve essere 'day', 'week' o 'month'."},
        )
    stmt = select(Transaction.transaction_date, Transaction.type, Transaction.amount).where(
        Transaction.user_id == user.id
    )
    if start_date is not None:
        stmt = stmt.where(Transaction.transaction_date >= start_date)
    if end_date is not None:
        stmt = stmt.where(Transaction.transaction_date <= end_date)

    buckets: dict[str, dict[str, Decimal]] = defaultdict(lambda: {"income": ZERO, "expense": ZERO})
    for transaction_date, type_, amount in db.execute(stmt).all():
        key = _bucket_key(transaction_date, granularity)
        buckets[key][type_] += Decimal(amount)

    ordered_keys = sorted(buckets.keys())
    return [
        TrendOut(bucket=key, income_total=buckets[key]["income"], expense_total=buckets[key]["expense"])
        for key in ordered_keys
    ]


def _parse_month(month: str | None) -> tuple[int, int]:
    if month is None:
        today = date.today()
        return today.year, today.month
    try:
        parts = month.split("-")
        year = int(parts[0])
        mon = int(parts[1])
        if not (1 <= mon <= 12):
            raise ValueError
        return year, mon
    except (IndexError, ValueError) as exc:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dati non validi.",
            field_errors={"month": "Formato atteso YYYY-MM."},
        ) from exc


def _month_bounds(year: int, mon: int) -> tuple[date, date]:
    last_day = calendar.monthrange(year, mon)[1]
    return date(year, mon, 1), date(year, mon, last_day)


def _month_totals(db: Session, user: User, start: date, end: date) -> tuple[Decimal, Decimal]:
    stmt = (
        select(Transaction.type, func.coalesce(func.sum(Transaction.amount), 0))
        .where(
            Transaction.user_id == user.id,
            Transaction.transaction_date >= start,
            Transaction.transaction_date <= end,
        )
        .group_by(Transaction.type)
    )
    totals = {"income": ZERO, "expense": ZERO}
    for type_, total in db.execute(stmt).all():
        totals[type_] = Decimal(total)
    return totals["income"], totals["expense"]


def _prev_month(year: int, mon: int) -> tuple[int, int]:
    return (year - 1, 12) if mon == 1 else (year, mon - 1)


def _delta_pct(current: Decimal, previous: Decimal) -> float | None:
    if previous == 0:
        return None
    return round(float((current - previous) / previous * 100), 2)


def get_insights(db: Session, user: User, month: str | None) -> InsightsOut:
    year, mon = _parse_month(month)
    month_key = f"{year:04d}-{mon:02d}"
    start, end = _month_bounds(year, mon)

    # --- Confronto mese corrente vs precedente ---
    cur_income, cur_expense = _month_totals(db, user, start, end)
    p_year, p_mon = _prev_month(year, mon)
    p_start, p_end = _month_bounds(p_year, p_mon)
    prev_income, prev_expense = _month_totals(db, user, p_start, p_end)

    current = MonthTotals(income=cur_income, expense=cur_expense, balance=cur_income - cur_expense)
    previous = MonthTotals(income=prev_income, expense=prev_expense, balance=prev_income - prev_expense)
    comparison = MonthComparison(
        current=current,
        previous=previous,
        income_delta_pct=_delta_pct(cur_income, prev_income),
        expense_delta_pct=_delta_pct(cur_expense, prev_expense),
        balance_delta=current.balance - previous.balance,
    )

    # --- Proiezione di fine mese (solo se stiamo guardando il mese in corso) ---
    today = date.today()
    days_in_month = calendar.monthrange(year, mon)[1]
    if year == today.year and mon == today.month:
        days_elapsed = today.day
    else:
        days_elapsed = days_in_month  # mese passato/futuro: il "ritmo" è l'intero mese
    projected = (cur_expense / days_elapsed * days_in_month) if days_elapsed > 0 else cur_expense
    projection = ProjectionOut(
        expense_so_far=cur_expense,
        expense_projected=projected.quantize(Decimal("0.01")),
        days_elapsed=days_elapsed,
        days_in_month=days_in_month,
    )

    # --- Saldo netto nel tempo: ultimi 6 mesi (cumulato) ---
    window: list[tuple[int, int]] = []
    wy, wm = year, mon
    for _ in range(6):
        window.append((wy, wm))
        wy, wm = _prev_month(wy, wm)
    window.reverse()  # dal più vecchio al più recente

    window_start = _month_bounds(window[0][0], window[0][1])[0]
    signed_amount = case(
        (Transaction.type == "income", Transaction.amount),
        else_=-Transaction.amount,
    )
    prior_net = db.scalar(
        select(func.coalesce(func.sum(signed_amount), 0)).where(
            Transaction.user_id == user.id, Transaction.transaction_date < window_start
        )
    )
    cumulative = Decimal(prior_net or 0)

    net_balance_trend: list[NetBalancePoint] = []
    for wy, wm in window:
        s, e = _month_bounds(wy, wm)
        inc, exp = _month_totals(db, user, s, e)
        net = inc - exp
        cumulative = cumulative + net
        net_balance_trend.append(NetBalancePoint(month=f"{wy:04d}-{wm:02d}", net=net, cumulative=cumulative))

    # --- Top 5 categorie di spesa del mese ---
    top_expense = get_by_category(db, user, "expense", start, end)[:5]

    return InsightsOut(
        month=month_key,
        comparison=comparison,
        projection=projection,
        net_balance_trend=net_balance_trend,
        top_expense_categories=top_expense,
    )


def get_savings_progress(db: Session, user: User) -> list[SavingsProgressOut]:
    stmt = select(SavingsGoal).where(SavingsGoal.user_id == user.id).order_by(SavingsGoal.created_at.desc())
    goals = db.scalars(stmt).all()
    result = []
    for goal in goals:
        progress = float(goal.current_amount / goal.target_amount * 100) if goal.target_amount > 0 else 0.0
        result.append(
            SavingsProgressOut(
                savings_goal_id=goal.id,
                name=goal.name,
                target_amount=goal.target_amount,
                current_amount=goal.current_amount,
                progress_pct=round(progress, 2),
            )
        )
    return result
