"""Collega i pagamenti ricorrenti a un obiettivo di risparmio

Aggiunge `recurring_payments.savings_goal_id` (nullable, FK ON DELETE SET
NULL). Quando un pagamento ricorrente collegato viene segnato come pagato,
il backend registra anche un contributo di pari importo sull'obiettivo.

Revision ID: 0004
Revises: 0003
Create Date: 2026-07-21

"""
from typing import Sequence, Union

from alembic import op

revision: str = "0004"
down_revision: Union[str, None] = "0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name != "mysql":
        raise RuntimeError(
            "La migrazione 0004 è scritta per MySQL/MariaDB. "
            f"Dialetto non supportato: {bind.dialect.name}."
        )
    op.execute("ALTER TABLE `recurring_payments` ADD COLUMN `savings_goal_id` INT UNSIGNED NULL AFTER `reminder_days`")
    op.execute("ALTER TABLE `recurring_payments` ADD KEY `idx_recurring_savings_goal` (`savings_goal_id`)")
    op.execute(
        "ALTER TABLE `recurring_payments` "
        "ADD CONSTRAINT `fk_recurring_payments_savings_goal` "
        "FOREIGN KEY (`savings_goal_id`) REFERENCES `savings_goals` (`id`) "
        "ON DELETE SET NULL ON UPDATE CASCADE"
    )


def downgrade() -> None:
    op.execute("ALTER TABLE `recurring_payments` DROP FOREIGN KEY `fk_recurring_payments_savings_goal`")
    op.execute("ALTER TABLE `recurring_payments` DROP KEY `idx_recurring_savings_goal`")
    op.execute("ALTER TABLE `recurring_payments` DROP COLUMN `savings_goal_id`")
