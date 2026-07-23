"""Conti/portafogli multipli con saldo per conto

Aggiunge la tabella `accounts` e `transactions.account_id`. Backfill per i
DB esistenti: crea un conto predefinito "Contante" per ogni utente e vi
assegna tutte le sue transazioni esistenti, così nessun movimento resta
orfano prima di aggiungere la foreign key.

Revision ID: 0005
Revises: 0004
Create Date: 2026-07-21

"""
from typing import Sequence, Union

from alembic import op

revision: str = "0005"
down_revision: Union[str, None] = "0004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


_CREATE_ACCOUNTS = """
CREATE TABLE `accounts` (
  `id`              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`         INT UNSIGNED NOT NULL,
  `name`            VARCHAR(100) NOT NULL,
  `type`            ENUM('cash','card','bank','other') NOT NULL DEFAULT 'cash',
  `initial_balance` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `is_default`      TINYINT(1) NOT NULL DEFAULT 0,
  `created_at`      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_accounts_user_name` (`user_id`, `name`),
  KEY `idx_accounts_user` (`user_id`),
  CONSTRAINT `fk_accounts_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
"""


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name != "mysql":
        raise RuntimeError(
            "La migrazione 0005 è scritta per MySQL/MariaDB. "
            f"Dialetto non supportato: {bind.dialect.name}."
        )
    op.execute(_CREATE_ACCOUNTS)

    # Conto predefinito "Contante" per ogni utente esistente.
    op.execute(
        "INSERT INTO `accounts` (`user_id`, `name`, `type`, `initial_balance`, `is_default`) "
        "SELECT `id`, 'Contante', 'cash', 0.00, 1 FROM `users`"
    )

    # Colonna account_id + backfill sulle transazioni esistenti.
    op.execute("ALTER TABLE `transactions` ADD COLUMN `account_id` INT UNSIGNED NULL AFTER `category_id`")
    op.execute(
        "UPDATE `transactions` t "
        "JOIN `accounts` a ON a.`user_id` = t.`user_id` AND a.`is_default` = 1 "
        "SET t.`account_id` = a.`id`"
    )

    # Indice + foreign key (dopo il backfill, così nessuna riga viola la FK).
    op.execute("ALTER TABLE `transactions` ADD KEY `idx_transactions_account` (`account_id`)")
    op.execute(
        "ALTER TABLE `transactions` "
        "ADD CONSTRAINT `fk_transactions_account` "
        "FOREIGN KEY (`account_id`) REFERENCES `accounts` (`id`) "
        "ON DELETE RESTRICT ON UPDATE CASCADE"
    )


def downgrade() -> None:
    op.execute("ALTER TABLE `transactions` DROP FOREIGN KEY `fk_transactions_account`")
    op.execute("ALTER TABLE `transactions` DROP KEY `idx_transactions_account`")
    op.execute("ALTER TABLE `transactions` DROP COLUMN `account_id`")
    op.execute("DROP TABLE IF EXISTS `accounts`")
