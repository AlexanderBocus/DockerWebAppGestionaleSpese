"""Aggiunge la tabella `budgets` (limiti di spesa mensili per categoria)

Migrazione incrementale sopra la baseline 0001. Coerente con la DDL
aggiunta in `database/schema.sql` (tabella + trigger di integrità sul
tipo/ownership della categoria). Scritta per MySQL/MariaDB come la
baseline; i test costruiscono lo schema da SQLAlchemy metadata, non da
Alembic (vedi backend/tests/conftest.py).

Revision ID: 0002
Revises: 0001
Create Date: 2026-07-21

"""
from typing import Sequence, Union

from alembic import op

revision: str = "0002"
down_revision: Union[str, None] = "0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


_CREATE_BUDGETS = """
CREATE TABLE `budgets` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`     INT UNSIGNED NOT NULL,
  `category_id` INT UNSIGNED NOT NULL,
  `amount`      DECIMAL(12,2) NOT NULL,
  `created_at`  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_budgets_user_category` (`user_id`, `category_id`),
  KEY `idx_budgets_category` (`category_id`),
  CONSTRAINT `fk_budgets_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_budgets_category`
    FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_budgets_amount_positive` CHECK (`amount` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
"""

_TRIGGERS = [
    """
    CREATE TRIGGER `trg_budgets_category_before_insert`
    BEFORE INSERT ON `budgets`
    FOR EACH ROW
    BEGIN
      DECLARE v_cat_type ENUM('income','expense','saving','recurring');
      DECLARE v_cat_user INT UNSIGNED;
      SELECT `type`, `user_id` INTO v_cat_type, v_cat_user
        FROM `categories` WHERE `id` = NEW.category_id;
      IF v_cat_type <> 'expense' THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'category.type deve essere expense per budgets';
      END IF;
      IF v_cat_user IS NOT NULL AND v_cat_user <> NEW.user_id THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'category non appartiene allo user del budget';
      END IF;
    END
    """,
    """
    CREATE TRIGGER `trg_budgets_category_before_update`
    BEFORE UPDATE ON `budgets`
    FOR EACH ROW
    BEGIN
      DECLARE v_cat_type ENUM('income','expense','saving','recurring');
      DECLARE v_cat_user INT UNSIGNED;
      SELECT `type`, `user_id` INTO v_cat_type, v_cat_user
        FROM `categories` WHERE `id` = NEW.category_id;
      IF v_cat_type <> 'expense' THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'category.type deve essere expense per budgets';
      END IF;
      IF v_cat_user IS NOT NULL AND v_cat_user <> NEW.user_id THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'category non appartiene allo user del budget';
      END IF;
    END
    """,
]

_TRIGGER_NAMES = [
    "trg_budgets_category_before_insert",
    "trg_budgets_category_before_update",
]


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name != "mysql":
        raise RuntimeError(
            "La migrazione 0002 è scritta per MySQL/MariaDB, coerente con "
            f"database/schema.sql. Dialetto non supportato: {bind.dialect.name}."
        )
    op.execute(_CREATE_BUDGETS)
    for trigger_sql in _TRIGGERS:
        op.execute(trigger_sql)


def downgrade() -> None:
    for name in _TRIGGER_NAMES:
        op.execute(f"DROP TRIGGER IF EXISTS `{name}`")
    op.execute("DROP TABLE IF EXISTS `budgets`")
