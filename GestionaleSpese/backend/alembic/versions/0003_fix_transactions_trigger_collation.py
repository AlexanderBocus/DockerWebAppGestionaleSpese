"""Corregge la collation nei trigger di validazione su `transactions`

I trigger `trg_transactions_category_before_insert/update` confrontano
una variabile locale ENUM (che eredita la collation di default del
server, utf8mb4_general_ci) con la colonna `transactions.type`
(utf8mb4_unicode_ci). Il confronto tra due operandi ENUM con collation
diverse solleva l'errore MySQL 1267 "Illegal mix of collations",
bloccando qualsiasi INSERT/UPDATE su transactions. Qui ricreiamo i due
trigger forzando una COLLATE esplicita sul confronto.

(I trigger su savings_goals/recurring_payments/budgets confrontano la
variabile con un literal di tipo stringa, quindi non soffrono del
problema e non vengono toccati.)

Revision ID: 0003
Revises: 0002
Create Date: 2026-07-21

"""
from typing import Sequence, Union

from alembic import op

revision: str = "0003"
down_revision: Union[str, None] = "0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _trigger(name: str, timing: str, comparison: str) -> str:
    return f"""
    CREATE TRIGGER `{name}`
    BEFORE {timing} ON `transactions`
    FOR EACH ROW
    BEGIN
      DECLARE v_cat_type ENUM('income','expense','saving','recurring');
      DECLARE v_cat_user INT UNSIGNED;
      SELECT `type`, `user_id` INTO v_cat_type, v_cat_user
        FROM `categories` WHERE `id` = NEW.category_id;
      IF v_cat_type <> NEW.type {comparison} THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'category.type non coerente con transactions.type';
      END IF;
      IF v_cat_user IS NOT NULL AND v_cat_user <> NEW.user_id THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'category non appartiene allo user della transazione';
      END IF;
    END
    """


_NAMES = [
    ("trg_transactions_category_before_insert", "INSERT"),
    ("trg_transactions_category_before_update", "UPDATE"),
]


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name != "mysql":
        raise RuntimeError(
            "La migrazione 0003 è specifica MySQL/MariaDB (trigger). "
            f"Dialetto non supportato: {bind.dialect.name}."
        )
    for name, timing in _NAMES:
        op.execute(f"DROP TRIGGER IF EXISTS `{name}`")
        op.execute(_trigger(name, timing, "COLLATE utf8mb4_unicode_ci"))


def downgrade() -> None:
    for name, timing in _NAMES:
        op.execute(f"DROP TRIGGER IF EXISTS `{name}`")
        op.execute(_trigger(name, timing, ""))
