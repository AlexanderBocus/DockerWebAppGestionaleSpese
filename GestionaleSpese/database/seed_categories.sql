-- =====================================================================
-- Gestionale Finanza Personale — Seed categorie predefinite
-- Da eseguire DOPO schema.sql. Idempotente: usa INSERT ... ON DUPLICATE
-- KEY UPDATE basato sull'unique (user_id, type, name) per essere
-- rieseguibile senza generare duplicati o errori.
--
-- Tutte le categorie predefinite hanno user_id = NULL e is_default = 1,
-- come richiesto dal contratto dati condiviso (PROJECT_BRIEF.md).
-- Icone: nomi indicativi coerenti con set icone comuni (es. Ionicons/
-- MaterialCommunityIcons usati lato React Native) — il frontend è
-- libero di rimappare la stringa `icon` sul proprio set se necessario.
-- =====================================================================

SET NAMES utf8mb4;

-- ---------------------------------------------------------------------
-- type = income
-- ---------------------------------------------------------------------
INSERT INTO `categories` (`user_id`, `type`, `name`, `icon`, `color`, `is_default`) VALUES
  (NULL, 'income', 'Stipendio',     'cash-outline',        '#2E7D32', 1),
  (NULL, 'income', 'Bonus',         'gift-outline',        '#43A047', 1),
  (NULL, 'income', 'Investimenti',  'trending-up-outline', '#00897B', 1),
  (NULL, 'income', 'Altro',         'ellipsis-horizontal-outline', '#78909C', 1)
ON DUPLICATE KEY UPDATE `icon` = VALUES(`icon`), `color` = VALUES(`color`), `is_default` = 1;

-- ---------------------------------------------------------------------
-- type = expense
-- ---------------------------------------------------------------------
INSERT INTO `categories` (`user_id`, `type`, `name`, `icon`, `color`, `is_default`) VALUES
  (NULL, 'expense', 'Casa',        'home-outline',          '#5D4037', 1),
  (NULL, 'expense', 'Spesa',       'cart-outline',           '#F4511E', 1),
  (NULL, 'expense', 'Trasporti',   'car-outline',            '#3949AB', 1),
  (NULL, 'expense', 'Salute',      'medkit-outline',         '#D81B60', 1),
  (NULL, 'expense', 'Svago',       'game-controller-outline','#8E24AA', 1),
  (NULL, 'expense', 'Altro',       'ellipsis-horizontal-outline', '#78909C', 1)
ON DUPLICATE KEY UPDATE `icon` = VALUES(`icon`), `color` = VALUES(`color`), `is_default` = 1;

-- ---------------------------------------------------------------------
-- type = saving
-- ---------------------------------------------------------------------
INSERT INTO `categories` (`user_id`, `type`, `name`, `icon`, `color`, `is_default`) VALUES
  (NULL, 'saving', 'Fondo Emergenza', 'shield-checkmark-outline', '#00695C', 1),
  (NULL, 'saving', 'Vacanze',         'airplane-outline',         '#0277BD', 1),
  (NULL, 'saving', 'Casa',            'home-outline',             '#5D4037', 1),
  (NULL, 'saving', 'Altro',           'ellipsis-horizontal-outline', '#78909C', 1)
ON DUPLICATE KEY UPDATE `icon` = VALUES(`icon`), `color` = VALUES(`color`), `is_default` = 1;

-- ---------------------------------------------------------------------
-- type = recurring
-- ---------------------------------------------------------------------
INSERT INTO `categories` (`user_id`, `type`, `name`, `icon`, `color`, `is_default`) VALUES
  (NULL, 'recurring', 'Abbonamenti Streaming', 'play-circle-outline', '#C62828', 1),
  (NULL, 'recurring', 'Palestra',              'barbell-outline',     '#EF6C00', 1),
  (NULL, 'recurring', 'Software',              'laptop-outline',      '#1565C0', 1),
  (NULL, 'recurring', 'Altro',                 'ellipsis-horizontal-outline', '#78909C', 1)
ON DUPLICATE KEY UPDATE `icon` = VALUES(`icon`), `color` = VALUES(`color`), `is_default` = 1;
