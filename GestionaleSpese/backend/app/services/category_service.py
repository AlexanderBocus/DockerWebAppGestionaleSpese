from __future__ import annotations

from fastapi import status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.category import Category
from app.models.recurring import RecurringPayment
from app.models.savings import SavingsGoal
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.category import CategoryCreate, CategoryUpdate

_NOT_FOUND = AppError(status_code=status.HTTP_404_NOT_FOUND, detail="Categoria non trovata.")
_FORBIDDEN = AppError(status_code=status.HTTP_403_FORBIDDEN, detail="Non è possibile modificare questa categoria.")


def list_categories(db: Session, user: User, type_: str | None) -> list[Category]:
    stmt = select(Category).where(or_(Category.user_id.is_(None), Category.user_id == user.id))
    if type_:
        stmt = stmt.where(Category.type == type_)
    stmt = stmt.order_by(Category.type, Category.is_default.desc(), Category.name)
    return list(db.scalars(stmt).all())


def create_category(db: Session, user: User, payload: CategoryCreate) -> Category:
    category = Category(
        user_id=user.id,
        type=payload.type,
        name=payload.name,
        icon=payload.icon,
        color=payload.color,
        is_default=False,
    )
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


def validate_category_for_use(db: Session, user: User, category_id: int, expected_type: str) -> Category:
    """Validazione esplicita PRIMA di scrivere su transactions/savings_goals/
    recurring_payments, per anticipare (e rendere il messaggio più chiaro
    di) i trigger DB `trg_*_category_before_insert/update` in
    database/schema.sql: il tipo della categoria deve combaciare e la
    categoria deve essere globale o dell'utente corrente.
    """
    category = db.get(Category, category_id)
    if category is None:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Categoria non valida.",
            field_errors={"category_id": "Categoria non trovata."},
        )
    if category.type != expected_type:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Categoria non valida.",
            field_errors={"category_id": f"La categoria deve essere di tipo '{expected_type}'."},
        )
    if category.user_id is not None and category.user_id != user.id:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Categoria non valida.",
            field_errors={"category_id": "Categoria non trovata."},
        )
    return category


def _get_owned_custom_category(db: Session, user: User, category_id: int) -> Category:
    category = db.get(Category, category_id)
    if category is None:
        raise _NOT_FOUND
    if category.is_default or category.user_id != user.id:
        raise _FORBIDDEN
    return category


def update_category(db: Session, user: User, category_id: int, payload: CategoryUpdate) -> Category:
    category = _get_owned_custom_category(db, user, category_id)
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(category, field, value)
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


def _category_reference_counts(db: Session, category_id: int) -> dict[str, int]:
    counts = {
        "transactions": db.scalar(
            select(Transaction.id).where(Transaction.category_id == category_id).limit(1)
        ),
        "savings_goals": db.scalar(
            select(SavingsGoal.id).where(SavingsGoal.category_id == category_id).limit(1)
        ),
        "recurring_payments": db.scalar(
            select(RecurringPayment.id).where(RecurringPayment.category_id == category_id).limit(1)
        ),
    }
    return {key: (1 if value is not None else 0) for key, value in counts.items()}


def delete_category(db: Session, user: User, category_id: int, reassign_to_category_id: int | None) -> None:
    category = _get_owned_custom_category(db, user, category_id)
    refs = _category_reference_counts(db, category_id)
    is_referenced = any(refs.values())

    if is_referenced and reassign_to_category_id is None:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            detail="La categoria è utilizzata da transazioni, progetti di risparmio o pagamenti ricorrenti e non può essere eliminata.",
            field_errors={
                "id": "Categoria referenziata: fornire 'reassign_to_category_id' per riassegnare i riferimenti prima dell'eliminazione."
            },
        )

    if is_referenced and reassign_to_category_id is not None:
        target = db.get(Category, reassign_to_category_id)
        if target is None or target.type != category.type:
            raise AppError(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Categoria di destinazione non valida.",
                field_errors={"reassign_to_category_id": "Deve esistere ed avere lo stesso type della categoria da eliminare."},
            )
        if target.user_id is not None and target.user_id != user.id:
            raise AppError(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Categoria di destinazione non valida.",
                field_errors={"reassign_to_category_id": "Categoria non accessibile."},
            )
        db.query(Transaction).filter(Transaction.category_id == category_id).update(
            {Transaction.category_id: reassign_to_category_id}
        )
        db.query(SavingsGoal).filter(SavingsGoal.category_id == category_id).update(
            {SavingsGoal.category_id: reassign_to_category_id}
        )
        db.query(RecurringPayment).filter(RecurringPayment.category_id == category_id).update(
            {RecurringPayment.category_id: reassign_to_category_id}
        )

    db.delete(category)
    db.commit()
