from datetime import date

from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.transaction import (
    TransactionCreate,
    TransactionListResponse,
    TransactionOut,
    TransactionUpdate,
)
from app.services import receipt_service, transaction_service

router = APIRouter(prefix="/api/transactions", tags=["transactions"])


@router.get("", response_model=TransactionListResponse)
def list_transactions(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    category_id: int | None = Query(default=None),
    type: str | None = Query(default=None, description="income|expense|all"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TransactionListResponse:
    items, total = transaction_service.list_transactions(
        db, current_user, start_date, end_date, category_id, type, page, page_size
    )
    return TransactionListResponse(
        items=[TransactionOut.model_validate(t) for t in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=TransactionOut, status_code=status.HTTP_201_CREATED)
def create_transaction(
    payload: TransactionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TransactionOut:
    transaction = transaction_service.create_transaction(db, current_user, payload)
    return TransactionOut.model_validate(transaction)


@router.get("/{transaction_id}", response_model=TransactionOut)
def get_transaction(
    transaction_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TransactionOut:
    transaction = transaction_service.get_owned_transaction(db, current_user, transaction_id)
    return TransactionOut.model_validate(transaction)


@router.put("/{transaction_id}", response_model=TransactionOut)
def update_transaction(
    transaction_id: int,
    payload: TransactionUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TransactionOut:
    transaction = transaction_service.update_transaction(db, current_user, transaction_id, payload)
    return TransactionOut.model_validate(transaction)


@router.delete("/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_transaction(
    transaction_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    transaction_service.delete_transaction(db, current_user, transaction_id)


# ---------------------------------------------------------------------
# Allegato (foto scontrino): una immagine per transazione.
# ---------------------------------------------------------------------
@router.post("/{transaction_id}/receipt", response_model=TransactionOut)
async def upload_receipt(
    transaction_id: int,
    file: UploadFile = File(..., description="Immagine JPG/PNG/WEBP/HEIC, max 10 MB."),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TransactionOut:
    content = await file.read()
    transaction = receipt_service.save_receipt(db, current_user, transaction_id, content, file.content_type)
    return TransactionOut.model_validate(transaction)


@router.get("/{transaction_id}/receipt")
def get_receipt(
    transaction_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    path, media_type = receipt_service.get_receipt_file(db, current_user, transaction_id)
    return FileResponse(path, media_type=media_type)


@router.delete("/{transaction_id}/receipt", response_model=TransactionOut)
def delete_receipt(
    transaction_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TransactionOut:
    transaction = receipt_service.delete_receipt(db, current_user, transaction_id)
    return TransactionOut.model_validate(transaction)
