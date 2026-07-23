from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.savings import (
    ContributionCreate,
    ContributionOut,
    SavingsGoalCreate,
    SavingsGoalOut,
    SavingsGoalUpdate,
)
from app.services import savings_service

router = APIRouter(prefix="/api/savings", tags=["savings"])


@router.get("", response_model=list[SavingsGoalOut])
def list_savings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SavingsGoalOut]:
    goals = savings_service.list_savings_goals(db, current_user)
    return [SavingsGoalOut.model_validate(g) for g in goals]


@router.post("", response_model=SavingsGoalOut, status_code=status.HTTP_201_CREATED)
def create_savings(
    payload: SavingsGoalCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SavingsGoalOut:
    goal = savings_service.create_savings_goal(db, current_user, payload)
    return SavingsGoalOut.model_validate(goal)


@router.get("/{goal_id}", response_model=SavingsGoalOut)
def get_savings(
    goal_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SavingsGoalOut:
    goal = savings_service.get_owned_goal(db, current_user, goal_id)
    return SavingsGoalOut.model_validate(goal)


@router.put("/{goal_id}", response_model=SavingsGoalOut)
def update_savings(
    goal_id: int,
    payload: SavingsGoalUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SavingsGoalOut:
    goal = savings_service.update_savings_goal(db, current_user, goal_id, payload)
    return SavingsGoalOut.model_validate(goal)


@router.delete("/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_savings(
    goal_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    savings_service.delete_savings_goal(db, current_user, goal_id)


@router.get("/{goal_id}/contributions", response_model=list[ContributionOut])
def list_contributions(
    goal_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ContributionOut]:
    contributions = savings_service.list_contributions(db, current_user, goal_id)
    return [ContributionOut.model_validate(c) for c in contributions]


@router.post("/{goal_id}/contributions", response_model=ContributionOut, status_code=status.HTTP_201_CREATED)
def add_contribution(
    goal_id: int,
    payload: ContributionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ContributionOut:
    contribution = savings_service.add_contribution(db, current_user, goal_id, payload)
    return ContributionOut.model_validate(contribution)


@router.delete("/{goal_id}/contributions/{contribution_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_contribution(
    goal_id: int,
    contribution_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    savings_service.delete_contribution(db, current_user, goal_id, contribution_id)
