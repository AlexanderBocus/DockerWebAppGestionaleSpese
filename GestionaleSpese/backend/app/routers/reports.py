from datetime import date

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models.user import User
from app.services import pdf_service, transaction_service

router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.get("/pdf")
def export_pdf(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    category_id: int | None = Query(default=None),
    type: str | None = Query(default=None, description="income|expense|all"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    transactions = transaction_service.list_transactions_for_export(
        db, current_user, start_date, end_date, category_id, type
    )
    pdf_bytes = pdf_service.generate_transactions_report_pdf(
        db, current_user, transactions, start_date, end_date, type
    )
    filename = "resoconto.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
