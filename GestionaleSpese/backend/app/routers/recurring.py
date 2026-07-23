from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.recurring import (
    ExecutionOut,
    MarkPaidRequest,
    RecurringPaymentCreate,
    RecurringPaymentOut,
    RecurringPaymentUpdate,
)
from app.services import recurring_service

router = APIRouter(prefix="/api/recurring", tags=["recurring"])


@router.get("", response_model=list[RecurringPaymentOut])
def list_recurring(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[RecurringPaymentOut]:
    items = recurring_service.list_recurring_payments(db, current_user)
    return [RecurringPaymentOut.model_validate(i) for i in items]


@router.post("", response_model=RecurringPaymentOut, status_code=status.HTTP_201_CREATED)
def create_recurring(
    payload: RecurringPaymentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RecurringPaymentOut:
    item = recurring_service.create_recurring_payment(db, current_user, payload)
    return RecurringPaymentOut.model_validate(item)


@router.get("/{recurring_id}", response_model=RecurringPaymentOut)
def get_recurring(
    recurring_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RecurringPaymentOut:
    item = recurring_service.get_owned_recurring(db, current_user, recurring_id)
    return RecurringPaymentOut.model_validate(item)


@router.put("/{recurring_id}", response_model=RecurringPaymentOut)
def update_recurring(
    recurring_id: int,
    payload: RecurringPaymentUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RecurringPaymentOut:
    item = recurring_service.update_recurring_payment(db, current_user, recurring_id, payload)
    return RecurringPaymentOut.model_validate(item)


@router.delete("/{recurring_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_recurring(
    recurring_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    recurring_service.delete_recurring_payment(db, current_user, recurring_id)


@router.post("/{recurring_id}/mark-paid", response_model=ExecutionOut)
def mark_paid(
    recurring_id: int,
    payload: MarkPaidRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ExecutionOut:
    execution = recurring_service.mark_paid(db, current_user, recurring_id, payload)
    return ExecutionOut.model_validate(execution)


@router.get("/{recurring_id}/executions", response_model=list[ExecutionOut])
def list_executions(
    recurring_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ExecutionOut]:
    executions = recurring_service.list_executions(db, current_user, recurring_id)
    return [ExecutionOut.model_validate(e) for e in executions]
