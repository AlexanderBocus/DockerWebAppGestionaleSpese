from __future__ import annotations

from decimal import Decimal

from fastapi import status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.savings import SavingsContribution, SavingsGoal
from app.models.user import User
from app.schemas.savings import ContributionCreate, SavingsGoalCreate, SavingsGoalUpdate
from app.services.category_service import validate_category_for_use

_GOAL_NOT_FOUND = AppError(status_code=status.HTTP_404_NOT_FOUND, detail="Progetto di risparmio non trovato.")
_CONTRIBUTION_NOT_FOUND = AppError(status_code=status.HTTP_404_NOT_FOUND, detail="Contributo non trovato.")


def list_savings_goals(db: Session, user: User) -> list[SavingsGoal]:
    stmt = select(SavingsGoal).where(SavingsGoal.user_id == user.id).order_by(SavingsGoal.created_at.desc())
    return list(db.scalars(stmt).all())


def get_owned_goal(db: Session, user: User, goal_id: int) -> SavingsGoal:
    goal = db.get(SavingsGoal, goal_id)
    if goal is None or goal.user_id != user.id:
        raise _GOAL_NOT_FOUND
    return goal


def create_savings_goal(db: Session, user: User, payload: SavingsGoalCreate) -> SavingsGoal:
    validate_category_for_use(db, user, payload.category_id, "saving")
    goal = SavingsGoal(
        user_id=user.id,
        category_id=payload.category_id,
        name=payload.name,
        target_amount=payload.target_amount,
        current_amount=Decimal("0.00"),
        target_date=payload.target_date,
    )
    db.add(goal)
    db.commit()
    db.refresh(goal)
    return goal


def update_savings_goal(db: Session, user: User, goal_id: int, payload: SavingsGoalUpdate) -> SavingsGoal:
    goal = get_owned_goal(db, user, goal_id)
    data = payload.model_dump(exclude_unset=True)
    if "category_id" in data:
        validate_category_for_use(db, user, data["category_id"], "saving")
    for field, value in data.items():
        setattr(goal, field, value)
    db.add(goal)
    db.commit()
    db.refresh(goal)
    return goal


def delete_savings_goal(db: Session, user: User, goal_id: int) -> None:
    goal = get_owned_goal(db, user, goal_id)
    db.delete(goal)
    db.commit()


def list_contributions(db: Session, user: User, goal_id: int) -> list[SavingsContribution]:
    goal = get_owned_goal(db, user, goal_id)
    stmt = (
        select(SavingsContribution)
        .where(SavingsContribution.savings_goal_id == goal.id)
        .order_by(SavingsContribution.contribution_date.desc(), SavingsContribution.id.desc())
    )
    return list(db.scalars(stmt).all())


def add_contribution(db: Session, user: User, goal_id: int, payload: ContributionCreate) -> SavingsContribution:
    # Lock della riga goal per evitare race condition su current_amount con
    # contributi concorrenti sullo stesso progetto.
    goal = db.execute(
        select(SavingsGoal).where(SavingsGoal.id == goal_id).with_for_update()
    ).scalar_one_or_none()
    if goal is None or goal.user_id != user.id:
        raise _GOAL_NOT_FOUND

    new_amount = goal.current_amount + payload.amount
    if new_amount < 0:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Il contributo porterebbe il saldo del progetto sotto zero.",
            field_errors={"amount": "Importo non disponibile: il prelievo supera il saldo attuale."},
        )

    contribution = SavingsContribution(
        savings_goal_id=goal.id,
        amount=payload.amount,
        contribution_date=payload.contribution_date,
        note=payload.note,
    )
    goal.current_amount = new_amount
    db.add_all([contribution, goal])
    db.commit()
    db.refresh(contribution)
    return contribution


def delete_contribution(db: Session, user: User, goal_id: int, contribution_id: int) -> None:
    goal = db.execute(
        select(SavingsGoal).where(SavingsGoal.id == goal_id).with_for_update()
    ).scalar_one_or_none()
    if goal is None or goal.user_id != user.id:
        raise _GOAL_NOT_FOUND

    contribution = db.get(SavingsContribution, contribution_id)
    if contribution is None or contribution.savings_goal_id != goal.id:
        raise _CONTRIBUTION_NOT_FOUND

    new_amount = goal.current_amount - contribution.amount
    if new_amount < 0:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Impossibile rimuovere il contributo: il saldo del progetto scenderebbe sotto zero.",
        )

    goal.current_amount = new_amount
    db.delete(contribution)
    db.add(goal)
    db.commit()
