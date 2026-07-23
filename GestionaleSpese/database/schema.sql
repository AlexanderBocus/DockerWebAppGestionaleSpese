-- =====================================================================
-- Gestionale Finanza Personale — Schema relazionale MySQL (XAMPP)
-- Engine: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_unicode_ci
--
-- Ordine di creazione rispetta le dipendenze FK:
--   users -> categories -> transactions
--                        -> savings_goals -> savings_contributions
--                        -> recurring_payments -> recurring_payment_executions
--
-- Convenzioni:
--   - Tutti gli id sono INT UNSIGNED AUTO_INCREMENT (scala adeguata per
--     un'app di finanza personale single-tenant-per-utente).
--   - Importi monetari: DECIMAL(12,2) (evita errori di arrotondamento
--     dei tipi floating point su valori finanziari).
--   - Timestamp: created_at/updated_at con default gestiti dal DB.
--   - CHECK constraints: applicati (sintassi supportata da MySQL >= 8.0.16
--     e MariaDB >= 10.2.1; su MySQL 5.7 la clausola viene parsificata ma
--     NON enforced — vedi note in database/README.md).
-- =====================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------
-- Tabella: users
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS `budgets`;
DROP TABLE IF EXISTS `recurring_payment_executions`;
DROP TABLE IF EXISTS `recurring_payments`;
DROP TABLE IF EXISTS `savings_contributions`;
DROP TABLE IF EXISTS `savings_goals`;
DROP TABLE IF EXISTS `transactions`;
DROP TABLE IF EXISTS `accounts`;
DROP TABLE IF EXISTS `categories`;
DROP TABLE IF EXISTS `users`;

CREATE TABLE `users` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email`         VARCHAR(255)  NOT NULL,
  `password_hash` VARCHAR(255)  NOT NULL,
  `full_name`     VARCHAR(150)  NOT NULL,
  `created_at`    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Tabella: categories
-- Predefinite: user_id NULL, is_default = 1 (seedate, non modificabili)
-- Personalizzate: user_id valorizzato, is_default = 0
-- ---------------------------------------------------------------------
CREATE TABLE `categories` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`    INT UNSIGNED NULL,
  `type`       ENUM('income','expense','saving','recurring') NOT NULL,
  `name`       VARCHAR(100) NOT NULL,
  `icon`       VARCHAR(50)  NULL,
  `color`      VARCHAR(20)  NULL,
  `is_default` TINYINT(1)   NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Colonna generata solo per applicare l'UNIQUE anche tra categorie
  -- predefinite: MySQL tratta ogni NULL come distinto in un indice
  -- UNIQUE, quindi un vincolo diretto su (user_id, type, name) NON
  -- impedirebbe duplicati tra le righe con user_id NULL (predefinite).
  -- IFNULL(user_id, 0) normalizza le predefinite su un unico valore
  -- comparabile, senza alterare la semantica di user_id (resta NULL).
  `user_scope` INT UNSIGNED GENERATED ALWAYS AS (IFNULL(`user_id`, 0)) STORED,
  PRIMARY KEY (`id`),
  KEY `idx_categories_user_type` (`user_id`, `type`),
  KEY `idx_categories_type` (`type`),
  UNIQUE KEY `uq_categories_scope_type_name` (`user_scope`, `type`, `name`),
  -- No ON UPDATE CASCADE here: MariaDB rejects a generated column
  -- (user_scope) that depends on a column with an ON UPDATE CASCADE FK.
  CONSTRAINT `fk_categories_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `chk_categories_default_global`
    CHECK (`is_default` = 0 OR `user_id` IS NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- NOTA: grazie a `user_scope`, l'UNIQUE (user_scope, type, name) blocca
-- sia duplicati tra le categorie personalizzate di uno stesso utente,
-- sia duplicati tra le categorie predefinite globali (tutte user_id
-- NULL -> user_scope 0). Questo rende sicuro un reseed idempotente
-- tramite INSERT ... ON DUPLICATE KEY UPDATE (vedi seed_categories.sql).
-- Assunzione: 0 non è mai un id utente reale (AUTO_INCREMENT parte da 1).

-- ---------------------------------------------------------------------
-- Tabella: accounts (conti/portafogli: contante, carta, conto corrente...)
-- Il saldo non è memorizzato: initial_balance + entrate - uscite del conto.
-- is_default marca il conto usato quando una transazione non ne specifica uno.
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- Tabella: transactions (entrate/uscite)
-- ---------------------------------------------------------------------
CREATE TABLE `transactions` (
  `id`               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`          INT UNSIGNED NOT NULL,
  `category_id`      INT UNSIGNED NOT NULL,
  `account_id`       INT UNSIGNED NULL,
  `type`             ENUM('income','expense') NOT NULL,
  `amount`           DECIMAL(12,2) NOT NULL,
  `description`      VARCHAR(255) NULL,
  `transaction_date` DATE NOT NULL,
  -- Allegato (foto scontrino): percorso relativo a UPLOADS_DIR del backend,
  -- es. "receipts/3/12.jpg". NULL = nessun allegato.
  `receipt_path`     VARCHAR(255) NULL,
  `created_at`       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_transactions_user_date` (`user_id`, `transaction_date`),
  KEY `idx_transactions_user_type` (`user_id`, `type`),
  KEY `idx_transactions_category` (`category_id`),
  KEY `idx_transactions_account` (`account_id`),
  CONSTRAINT `fk_transactions_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_transactions_category`
    FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_transactions_account`
    FOREIGN KEY (`account_id`) REFERENCES `accounts` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_transactions_amount_positive` CHECK (`amount` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Tabella: savings_goals (progetti di risparmio)
-- current_amount è denormalizzato (somma dei contributi) per letture
-- veloci; va mantenuto in sync dal backend in una transazione insieme
-- all'INSERT/DELETE su savings_contributions (vedi README).
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- Tabella: savings_contributions (versamenti/prelievi)
-- amount: positivo = versamento, negativo = prelievo (mai zero).
-- Appartiene esclusivamente al progetto -> ON DELETE CASCADE.
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- Tabella: recurring_payments (pagamenti ricorsivi/abbonamenti)
-- ---------------------------------------------------------------------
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
  `savings_goal_id` INT UNSIGNED NULL,
  `created_at`     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_recurring_user_active_due` (`user_id`, `is_active`, `next_due_date`),
  KEY `idx_recurring_category` (`category_id`),
  KEY `idx_recurring_next_due_date` (`next_due_date`),
  KEY `idx_recurring_savings_goal` (`savings_goal_id`),
  CONSTRAINT `fk_recurring_payments_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_recurring_payments_category`
    FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  -- Obiettivo di risparmio collegato (opzionale): eliminandolo il pagamento
  -- resta ma viene scollegato (SET NULL).
  CONSTRAINT `fk_recurring_payments_savings_goal`
    FOREIGN KEY (`savings_goal_id`) REFERENCES `savings_goals` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `chk_recurring_amount_positive` CHECK (`amount` > 0),
  CONSTRAINT `chk_recurring_dates_order`
    CHECK (`end_date` IS NULL OR `end_date` >= `start_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Tabella: recurring_payment_executions (storico esecuzioni)
-- transaction_id NULL finché non pagato; se la transazione collegata
-- viene eliminata, l'esecuzione resta come storico (SET NULL).
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- Tabella: budgets (limiti di spesa mensili per categoria)
-- amount = tetto mensile ricorrente per una categoria di tipo 'expense'.
-- Lo "speso" NON è memorizzato: si calcola a runtime dalle transactions
-- del mese richiesto. Un solo budget per (user, category).
-- ---------------------------------------------------------------------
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

SET FOREIGN_KEY_CHECKS = 1;

-- =====================================================================
-- Trigger di integrità applicativa (difesa in profondità, oltre alla
-- validazione lato backend):
--   1) La categoria usata da transactions/savings_goals/recurring_payments
--      deve avere `type` coerente con l'entità che la referenzia.
--   2) La categoria usata deve essere globale (user_id NULL) oppure
--      appartenere allo stesso user_id della riga che la referenzia
--      (un utente non può usare la categoria personalizzata di un altro).
-- Nota: MySQL non supporta CHECK cross-tabella; i trigger sono
-- l'unico modo per applicare questa regola a livello DB.
-- =====================================================================

DELIMITER $$

DROP TRIGGER IF EXISTS `trg_transactions_category_before_insert`$$
CREATE TRIGGER `trg_transactions_category_before_insert`
BEFORE INSERT ON `transactions`
FOR EACH ROW
BEGIN
  DECLARE v_cat_type ENUM('income','expense','saving','recurring');
  DECLARE v_cat_user INT UNSIGNED;
  SELECT `type`, `user_id` INTO v_cat_type, v_cat_user
    FROM `categories` WHERE `id` = NEW.category_id;
  -- COLLATE esplicito: la variabile ENUM locale eredita la collation di
  -- default del server (utf8mb4_general_ci) mentre la colonna è
  -- utf8mb4_unicode_ci; senza forzare la collation il confronto tra due
  -- operandi ENUM solleva l'errore 1267 "Illegal mix of collations".
  IF v_cat_type <> NEW.type COLLATE utf8mb4_unicode_ci THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'category.type non coerente con transactions.type';
  END IF;
  IF v_cat_user IS NOT NULL AND v_cat_user <> NEW.user_id THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'category non appartiene allo user della transazione';
  END IF;
END$$

DROP TRIGGER IF EXISTS `trg_transactions_category_before_update`$$
CREATE TRIGGER `trg_transactions_category_before_update`
BEFORE UPDATE ON `transactions`
FOR EACH ROW
BEGIN
  DECLARE v_cat_type ENUM('income','expense','saving','recurring');
  DECLARE v_cat_user INT UNSIGNED;
  SELECT `type`, `user_id` INTO v_cat_type, v_cat_user
    FROM `categories` WHERE `id` = NEW.category_id;
  -- COLLATE esplicito: la variabile ENUM locale eredita la collation di
  -- default del server (utf8mb4_general_ci) mentre la colonna è
  -- utf8mb4_unicode_ci; senza forzare la collation il confronto tra due
  -- operandi ENUM solleva l'errore 1267 "Illegal mix of collations".
  IF v_cat_type <> NEW.type COLLATE utf8mb4_unicode_ci THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'category.type non coerente con transactions.type';
  END IF;
  IF v_cat_user IS NOT NULL AND v_cat_user <> NEW.user_id THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'category non appartiene allo user della transazione';
  END IF;
END$$

DROP TRIGGER IF EXISTS `trg_savings_goals_category_before_insert`$$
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
END$$

DROP TRIGGER IF EXISTS `trg_savings_goals_category_before_update`$$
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
END$$

DROP TRIGGER IF EXISTS `trg_recurring_payments_category_before_insert`$$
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
END$$

DROP TRIGGER IF EXISTS `trg_recurring_payments_category_before_update`$$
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
END$$

DROP TRIGGER IF EXISTS `trg_budgets_category_before_insert`$$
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
END$$

DROP TRIGGER IF EXISTS `trg_budgets_category_before_update`$$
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
END$$

DELIMITER ;
