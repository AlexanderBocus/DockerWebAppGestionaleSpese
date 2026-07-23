from datetime import datetime

from sqlalchemy import DateTime, Enum, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

CATEGORY_TYPES = ("income", "expense", "saving", "recurring")


class Category(Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    type: Mapped[str] = mapped_column(Enum(*CATEGORY_TYPES, name="category_type"), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    icon: Mapped[str | None] = mapped_column(String(50), nullable=True)
    color: Mapped[str | None] = mapped_column(String(20), nullable=True)
    is_default: Mapped[bool] = mapped_column(default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.current_timestamp())
    # NOTA: `user_scope` esiste nello schema DB come colonna GENERATED
    # ALWAYS AS (IFNULL(user_id, 0)) STORED, usata solo dal vincolo UNIQUE
    # del DB. Non è mappata qui: SQLAlchemy non deve mai scriverla (le
    # colonne generate rifiutano INSERT/UPDATE espliciti in MySQL) e il
    # backend non ha bisogno di leggerla.

    user = relationship("User", back_populates="categories")
