"""Allegato (foto scontrino) sulle transazioni

Aggiunge `transactions.receipt_path`: percorso RELATIVO del file rispetto a
`settings.UPLOADS_DIR` (es. "receipts/3/12.jpg"). I file risiedono su un
volume Docker dedicato, non nel database.

Revision ID: 0006
Revises: 0005
Create Date: 2026-07-22

"""
from typing import Sequence, Union

from alembic import op

revision: str = "0006"
down_revision: Union[str, None] = "0005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name != "mysql":
        raise RuntimeError(
            "La migrazione 0006 è scritta per MySQL/MariaDB. "
            f"Dialetto non supportato: {bind.dialect.name}."
        )
    op.execute(
        "ALTER TABLE `transactions` ADD COLUMN `receipt_path` VARCHAR(255) NULL AFTER `transaction_date`"
    )


def downgrade() -> None:
    op.execute("ALTER TABLE `transactions` DROP COLUMN `receipt_path`")
