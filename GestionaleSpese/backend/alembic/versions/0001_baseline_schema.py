"""Baseline: rispecchia database/schema.sql (v1)

Questa migrazione NON è la fonte di verità dello schema: lo schema è
posseduto e gestito dal Database Manager tramite `database/schema.sql` +
`database/seed_categories.sql` (workflow consigliato: phpMyAdmin o mysql
CLI, vedi `database/README.md`). Questa migrazione esiste per dare ad
Alembic un punto di partenza (revisione "0001") su cui appoggiare le
migrazioni incrementali future, ed è scritta per essere bit-a-bit
equivalente alla DDL di `database/schema.sql` (tabelle + trigger di
integrità), cosicché:

  - su un DB già provisionato con `schema.sql`, il workflow corretto è
    `alembic stamp head` (NON `alembic upgrade head`, che tenterebbe di
    ricreare tabelle già esistenti);
  - su un DB vuoto (es. ambiente di test/CI senza accesso a phpMyAdmin),
    `alembic upgrade head` crea uno schema equivalente.

Il seed delle categorie predefinite (`database/seed_categories.sql`)
resta fuori da Alembic: è un dato applicativo idempotente, non DDL, e
resta di competenza del Database Manager.

Revision ID: 0001
Revises:
Create Date: 2026-07-20

"""
from typing import Sequence, Union

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


_CREATE_USERS = """
CREATE TABLE `users` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email`         VARCHAR(255)  NOT NULL,
  `password_hash` VARCHAR(255)  NOT NULL,
  `full_name`     VARCHAR(150)  NOT NULL,
  `created_at`    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
"""

_CREATE_CATEGORIES = """
CREATE TABLE `categories` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`    INT UNSIGNED NULL,
  `type`       ENUM('income','expense','saving','recurring') NOT NULL,
  `name`       VARCHAR(100) NOT NULL,
  `icon`       VARCHAR(50)  NULL,
  `color`      VARCHAR(20)  NULL,
  `is_default` TINYINT(1)   NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `user_scope` INT UNSIGNED GENERATED ALWAYS AS (IFNULL(`user_id`, 0)) STORED,
  PRIMARY KEY (`id`),
  KEY `idx_categories_user_type` (`user_id`, `type`),
  KEY `idx_categories_type` (`type`),
  UNIQUE KEY `uq_categories_scope_type_name` (`user_scope`, `type`, `name`),
  CONSTRAINT `fk_categories_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_categories_default_global`
    CHECK (`is_default` = 0 OR `user_id` IS NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
"""

_CREATE_TRANSACTIONS = """
CREATE TABLE `transactions` (
  `id`               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`          INT UNSIGNED NOT NULL,
  `category_id`      INT UNSIGNED NOT NULL,
  `type`             ENUM('income','expense') NOT NULL,
  `amount`           DECIMAL(12,2) NOT NULL,
  `description`      VARCHAR(255) NULL,
  `transaction_date` DATE NOT NULL,
  `created_at`       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_transactions_user_date` (`user_id`, `transaction_date`),
  KEY `idx_transactions_user_type` (`user_id`, `type`),
  KEY `idx_transactions_category` (`category_id`),
  CONSTRAINT `fk_transactions_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_transactions_category`
    FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_transactions_amount_positive` CHECK (`amount` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
"""

_CREATE_SAVINGS_GOALS = """
CREATE TABLE `savings_goals` (
  `id`             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`        INT UNSIGNED NOT NULL,
  `category_id`    INT UNSIGNED NOT NULL,
  `name`           VARCHAR(150) NOT NULL,
  `target_amount`  DECIMAL(12,2) NOT NULL,
  `current_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `target_date`    DATE NULL,
  `status`         ENUM('active','completed','cancelled') NOT NULL DEFAULT 'active',
  `created_at`     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_savings_goals_user` (`user_id`),
  KEY `idx_savings_goals_category` (`category_id`),
  KEY `idx_savings_goals_status` (`user_id`, `status`),
  CONSTRAINT `fk_savings_goals_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_savings_goals_category`
    FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_savings_goals_target_positive` CHECK (`target_amount` > 0),
  CONSTRAINT `chk_savings_goals_current_nonnegative` CHECK (`current_amount` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
"""

_CREATE_SAVINGS_CONTRIBUTIONS = """
CREATE TABLE `savings_contributions` (
  `id`                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `savings_goal_id`   INT UNSIGNED NOT NULL,
  `amount`            DECIMAL(12,2) NOT NULL,
  `contribution_date` DATE NOT NULL,
  `note`              VARCHAR(255) NULL,
  `created_at`        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_contributions_goal_date` (`savings_goal_id`, `contribution_date`),
  CONSTRAINT `fk_contributions_goal`
    FOREIGN KEY (`savings_goal_id`) REFERENCES `savings_goals` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_contributions_amount_nonzero` CHECK (`amount` <> 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
"""

_CREATE_RECURRING_PAYMENTS = """
CREATE TABLE `recurring_payments` (
  `id`             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`        INT UNSIGNED NOT NULL,
  `category_id`    INT UNSIGNED NOT NULL,
  `name`           VARCHAR(150) NOT NULL,
  `amount`         DECIMAL(12,2) NOT NULL,
  `frequency`      ENUM('weekly','monthly','yearly','custom') NOT NULL,
  `start_date`     DATE NOT NULL,
  `next_due_date`  DATE NOT NULL,
  `end_date`       DATE NULL,
  `is_active`      TINYINT(1) NOT NULL DEFAULT 1,
  `reminder_days`  SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `created_at`     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_recurring_user_active_due` (`user_id`, `is_active`, `next_due_date`),
  KEY `idx_recurring_category` (`category_id`),
  KEY `idx_recurring_next_due_date` (`next_due_date`),
  CONSTRAINT `fk_recurring_payments_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_recurring_payments_category`
    FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_recurring_amount_positive` CHECK (`amount` > 0),
  CONSTRAINT `chk_recurring_dates_order`
    CHECK (`end_date` IS NULL OR `end_date` >= `start_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
"""

_CREATE_RECURRING_PAYMENT_EXECUTIONS = """
CREATE TABLE `recurring_payment_executions` (
  `id`                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `recurring_payment_id` INT UNSIGNED NOT NULL,
  `transaction_id`      INT UNSIGNED NULL,
  `due_date`            DATE NOT NULL,
  `paid_date`           DATE NULL,
  `status`              ENUM('pending','paid','skipped') NOT NULL DEFAULT 'pending',
  `created_at`          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_execution_payment_due_date` (`recurring_payment_id`, `due_date`),
  KEY `idx_executions_status` (`status`),
  KEY `idx_executions_transaction` (`transaction_id`),
  CONSTRAINT `fk_executions_recurring_payment`
    FOREIGN KEY (`recurring_payment_id`) REFERENCES `recurring_payments` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_executions_transaction`
    FOREIGN KEY (`transaction_id`) REFERENCES `transactions` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
"""

_TRIGGERS = [
    """
    CREATE TRIGGER `trg_transactions_category_before_insert`
    BEFORE INSERT ON `transactions`
    FOR EACH ROW
    BEGIN
      DECLARE v_cat_type ENUM('income','expense','saving','recurring');
      DECLARE v_cat_user INT UNSIGNED;
      SELECT `type`, `user_id` INTO v_cat_type, v_cat_user
        FROM `categories` WHERE `id` = NEW.category_id;
      IF v_cat_type <> NEW.type THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'category.type non coerente con transactions.type';
      END IF;
      IF v_cat_user IS NOT NULL AND v_cat_user <> NEW.user_id THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'category non appartiene allo user della transazione';
      END IF;
    END
    """,
    """
    CREATE TRIGGER `trg_transactions_category_before_update`
    BEFORE UPDATE ON `transactions`
    FOR EACH ROW
    BEGIN
      DECLARE v_cat_type ENUM('income','expense','saving','recurring');
      DECLARE v_cat_user INT UNSIGNED;
      SELECT `type`, `user_id` INTO v_cat_type, v_cat_user
        FROM `categories` WHERE `id` = NEW.category_id;
      IF v_cat_type <> NEW.type THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'category.type non coerente con transactions.type';
      END IF;
      IF v_cat_user IS NOT NULL AND v_cat_user <> NEW.user_id THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'category non appartiene allo user della transazione';
      END IF;
    END
    """,
    """
    CREATE TRIGGER `trg_savings_goals_category_before_insert`
    BEFORE INSERT ON `savings_goals`
    FOR EACH ROW
    BEGIN
      DECLARE v_cat_type ENUM('income','expense','saving','recurring');
      DECLARE v_cat_user INT UNSIGNED;
      SELECT `type`, `user_id` INTO v_cat_type, v_cat_user
        FROM `categories` WHERE `id` = NEW.category_id;
      IF v_cat_type <> 'saving' THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'category.type deve essere saving per savings_goals';
      END IF;
      IF v_cat_user IS NOT NULL AND v_cat_user <> NEW.user_id THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'category non appartiene allo user del progetto di risparmio';
      END IF;
    END
    """,
    """
    CREATE TRIGGER `trg_savings_goals_category_before_update`
    BEFORE UPDATE ON `savings_goals`
    FOR EACH ROW
    BEGIN
      DECLARE v_cat_type ENUM('income','expense','saving','recurring');
      DECLARE v_cat_user INT UNSIGNED;
      SELECT `type`, `user_id` INTO v_cat_type, v_cat_user
        FROM `categories` WHERE `id` = NEW.category_id;
      IF v_cat_type <> 'saving' THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'category.type deve essere saving per savings_goals';
      END IF;
      IF v_cat_user IS NOT NULL AND v_cat_user <> NEW.user_id THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'category non appartiene allo user del progetto di risparmio';
      END IF;
    END
    """,
    """
    CREATE TRIGGER `trg_recurring_payments_category_before_insert`
    BEFORE INSERT ON `recurring_payments`
    FOR EACH ROW
    BEGIN
      DECLARE v_cat_type ENUM('income','expense','saving','recurring');
      DECLARE v_cat_user INT UNSIGNED;
      SELECT `type`, `user_id` INTO v_cat_type, v_cat_user
        FROM `categories` WHERE `id` = NEW.category_id;
      IF v_cat_type <> 'recurring' THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'category.type deve essere recurring per recurring_payments';
      END IF;
      IF v_cat_user IS NOT NULL AND v_cat_user <> NEW.user_id THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'category non appartiene allo user del pagamento ricorrente';
      END IF;
    END
    """,
    """
    CREATE TRIGGER `trg_recurring_payments_category_before_update`
    BEFORE UPDATE ON `recurring_payments`
    FOR EACH ROW
    BEGIN
      DECLARE v_cat_type ENUM('income','expense','saving','recurring');
      DECLARE v_cat_user INT UNSIGNED;
      SELECT `type`, `user_id` INTO v_cat_type, v_cat_user
        FROM `categories` WHERE `id` = NEW.category_id;
      IF v_cat_type <> 'recurring' THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'category.type deve essere recurring per recurring_payments';
      END IF;
      IF v_cat_user IS NOT NULL AND v_cat_user <> NEW.user_id THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'category non appartiene allo user del pagamento ricorrente';
      END IF;
    END
    """,
]

_TRIGGER_NAMES = [
    "trg_transactions_category_before_insert",
    "trg_transactions_category_before_update",
    "trg_savings_goals_category_before_insert",
    "trg_savings_goals_category_before_update",
    "trg_recurring_payments_category_before_insert",
    "trg_recurring_payments_category_before_update",
]


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name != "mysql":
        # I trigger e le colonne GENERATED usano sintassi MySQL/MariaDB.
        # Su altri dialetti (es. SQLite in test) questa baseline non è
        # applicabile: i test usano le tabelle create direttamente da
        # SQLAlchemy metadata (vedi backend/tests/conftest.py), non Alembic.
        raise RuntimeError(
            "La baseline Alembic 0001 è scritta per MySQL/MariaDB (XAMPP), "
            "coerente con database/schema.sql. Dialetto non supportato: "
            f"{bind.dialect.name}."
        )

    for ddl in (
        _CREATE_USERS,
        _CREATE_CATEGORIES,
        _CREATE_TRANSACTIONS,
        _CREATE_SAVINGS_GOALS,
        _CREATE_SAVINGS_CONTRIBUTIONS,
        _CREATE_RECURRING_PAYMENTS,
        _CREATE_RECURRING_PAYMENT_EXECUTIONS,
    ):
        op.execute(ddl)

    for trigger_sql in _TRIGGERS:
        op.execute(trigger_sql)


def downgrade() -> None:
    for name in _TRIGGER_NAMES:
        op.execute(f"DROP TRIGGER IF EXISTS `{name}`")

    for table in (
        "recurring_payment_executions",
        "recurring_payments",
        "savings_contributions",
        "savings_goals",
        "transactions",
        "categories",
        "users",
    ):
        op.execute(f"DROP TABLE IF EXISTS `{table}`")
