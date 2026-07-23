from datetime import datetime
from decimal import Decimal

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Numeric, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

ACCOUNT_TYPES = ("cash", "card", "bank", "other")


class Account(Base):
    """Conto/portafoglio dell'utente (contante, carta, conto corrente...).

    Il saldo NON è memorizzato: si calcola come
    `initial_balance + entrate - uscite` sulle transazioni collegate.
    `is_default` marca il conto usato quando una transazione non ne specifica
    uno (es. generata da un pagamento ricorrente).
    """

    __tablename__ = "accounts"
    __table_args__ = (UniqueConstraint("user_id", "name", name="uq_accounts_user_name"),)

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    type: Mapped[str] = mapped_column(Enum(*ACCOUNT_TYPES, name="account_type"), nullable=False, default="cash")
    initial_balance: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    is_default: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.current_timestamp())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.current_timestamp(), onupdate=func.current_timestamp()
    )

    user = relationship("User", back_populates="accounts")
