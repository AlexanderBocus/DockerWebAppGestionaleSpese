from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import Boolean, Date, DateTime, Enum, ForeignKey, Numeric, SmallInteger, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

RECURRING_FREQUENCIES = ("weekly", "monthly", "yearly", "custom")
EXECUTION_STATUSES = ("pending", "paid", "skipped")


class RecurringPayment(Base):
    __tablename__ = "recurring_payments"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    frequency: Mapped[str] = mapped_column(Enum(*RECURRING_FREQUENCIES, name="recurring_frequency"), nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    next_due_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    reminder_days: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=0)
    # Collegamento opzionale a un obiettivo di risparmio: quando il pagamento
    # viene segnato come pagato, oltre alla transazione di spesa viene
    # registrato un contributo di pari importo sull'obiettivo (es. "50€/mese
    # verso Vacanza"). ON DELETE SET NULL: eliminando l'obiettivo il
    # pagamento resta, semplicemente scollegato.
    savings_goal_id: Mapped[int | None] = mapped_column(
        ForeignKey("savings_goals.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.current_timestamp())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.current_timestamp(), onupdate=func.current_timestamp()
    )

    user = relationship("User", back_populates="recurring_payments")
    category = relationship("Category")
    savings_goal = relationship("SavingsGoal")
    executions = relationship(
        "RecurringPaymentExecution", back_populates="recurring_payment", cascade="all, delete-orphan",
        order_by="RecurringPaymentExecution.due_date",
    )


class RecurringPaymentExecution(Base):
    __tablename__ = "recurring_payment_executions"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    recurring_payment_id: Mapped[int] = mapped_column(
        ForeignKey("recurring_payments.id", ondelete="CASCADE"), nullable=False
    )
    transaction_id: Mapped[int | None] = mapped_column(ForeignKey("transactions.id", ondelete="SET NULL"), nullable=True)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    paid_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(Enum(*EXECUTION_STATUSES, name="execution_status"), nullable=False, default="pending")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.current_timestamp())

    recurring_payment = relationship("RecurringPayment", back_populates="executions")
    transaction = relationship("Transaction")
