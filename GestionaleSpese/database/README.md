# Database — Gestionale Finanza Personale

Schema MySQL relazionale per l'app, pensato per essere eseguito su **XAMPP**
(Apache + MySQL/MariaDB + phpMyAdmin). Questa cartella è di proprietà del
Database Manager: schema, seed delle categorie predefinite, indici e
vincoli di integrità referenziale.

## Contenuto

| File | Scopo |
|---|---|
| `schema.sql` | DDL completo: tabelle, chiavi, indici, vincoli CHECK, trigger di integrità. Distruttivo: fa `DROP TABLE IF EXISTS` su tutte le tabelle del progetto prima di ricrearle. |
| `seed_categories.sql` | Inserisce (in modo idempotente) le categorie predefinite globali (`user_id = NULL`, `is_default = 1`) per ognuno dei 4 `type`. Da eseguire **dopo** `schema.sql`. |

Nome database consigliato: **`gestionale_finanza`**.

## Import su XAMPP

### Opzione A — phpMyAdmin (GUI)

1. Avvia Apache e MySQL dal pannello di controllo XAMPP.
2. Apri `http://localhost/phpmyadmin`.
3. Crea un nuovo database chiamato `gestionale_finanza` con collation
   `utf8mb4_unicode_ci` (scheda "Nuovo" nella sidebar).
4. Seleziona il database appena creato, vai su "Importa", scegli il file
   `database/schema.sql` ed esegui.
5. Ripeti l'importazione con `database/seed_categories.sql`.

### Opzione B — mysql CLI

Da una shell con `mysql` disponibile nel PATH (tipicamente
`C:\xampp\mysql\bin\mysql.exe` su Windows):

```powershell
& "C:\xampp\mysql\bin\mysql.exe" -u root -p -e "CREATE DATABASE IF NOT EXISTS gestionale_finanza CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
& "C:\xampp\mysql\bin\mysql.exe" -u root -p gestionale_finanza < "database\schema.sql"
& "C:\xampp\mysql\bin\mysql.exe" -u root -p gestionale_finanza < "database\seed_categories.sql"
```

(Su installazione XAMPP di default l'utente `root` non ha password; se è
stata impostata una password durante la configurazione di XAMPP, inserirla
al prompt. **Non** salvare la password in chiaro in script versionati.)

### Stringa di connessione per il backend (SQLAlchemy / PyMySQL)

```
mysql+pymysql://<user>:<password>@127.0.0.1:3306/gestionale_finanza?charset=utf8mb4
```

Il backend (FastAPI) è responsabile di leggere queste credenziali da
variabili d'ambiente/`.env`, mai da valori hardcoded (vedi security policy
del progetto).

## Come vengono gestite le categorie predefinite vs personalizzate

- **Predefinite**: `user_id = NULL`, `is_default = 1`. Sono globali,
  condivise da tutti gli utenti, seedate una sola volta da
  `seed_categories.sql` e **non modificabili/eliminabili** dall'app (il
  backend deve rifiutare `PUT`/`DELETE` su categorie con `is_default = 1`,
  come da `API_CONTRACT.md`).
- **Personalizzate**: `user_id` valorizzato con l'id dell'utente
  proprietario, `is_default = 0`. Modificabili/eliminabili solo dal
  proprietario.
- Il vincolo `chk_categories_default_global` a livello DB impedisce che
  una riga con `is_default = 1` abbia `user_id` valorizzato (coerenza
  minima anche se il backend ha un bug).
- L'indice UNIQUE `uq_categories_scope_type_name` usa una colonna generata
  `user_scope = IFNULL(user_id, 0)` per evitare duplicati sia tra le
  categorie personalizzate di uno stesso utente, sia tra le categorie
  predefinite globali (che condividono tutte `user_id NULL`). Questo rende
  sicuro rieseguire `seed_categories.sql` (usa `INSERT ... ON DUPLICATE KEY
  UPDATE`) senza generare righe duplicate.
- **Eliminazione categoria referenziata**: la FK `fk_transactions_category`
  (e analoghe su `savings_goals`/`recurring_payments`) usa `ON DELETE
  RESTRICT`: il DB blocca fisicamente la `DELETE` se la categoria è ancora
  referenziata, così lo storico non si perde mai. Il backend deve
  implementare la logica applicativa richiesta da `API_CONTRACT.md`
  (bloccare con errore esplicito, oppure offrire la riassegnazione delle
  transazioni alla categoria "Altro" prima di eliminare).

## Note sui trigger di integrità

`schema.sql` include 6 trigger (`BEFORE INSERT`/`BEFORE UPDATE` su
`transactions`, `savings_goals`, `recurring_payments`) che verificano, a
livello database, che:

1. Il `type` della categoria referenziata sia coerente con l'entità
   (es. una `transaction` di tipo `expense` non può usare una categoria
   `type = saving`).
2. La categoria usata sia globale (`user_id NULL`) oppure appartenga allo
   stesso utente della riga che la referenzia (un utente non può usare la
   categoria personalizzata di un altro utente).

Questi controlli sono **difesa in profondità**: la validazione primaria
resta lato backend (FastAPI/Pydantic), ma il DB non si fida ciecamente e
rifiuta comunque righe incoerenti con `SIGNAL SQLSTATE '45000'` (che il
driver Python solleva come eccezione SQL — il backend deve gestirla e
tradurla in un errore 400 nel formato stabile previsto da
`API_CONTRACT.md`).

## Note sui CHECK constraint

I `CONSTRAINT ... CHECK (...)` nello schema (es. `amount > 0`) sono
**enforced** su MySQL >= 8.0.16 e MariaDB >= 10.2.1. XAMPP recenti
includono MariaDB 10.4+, quindi i CHECK sono attivi di default. Se il
proprio pacchetto XAMPP monta MySQL 5.7 (versione più datata), la sintassi
viene accettata ma **ignorata silenziosamente**: in quel caso la
validazione `amount > 0` deve essere garantita esclusivamente dal backend.
Verificare la versione con `SELECT VERSION();`.

## `current_amount` su `savings_goals`

Il campo `savings_goals.current_amount` è denormalizzato (somma dei
`savings_contributions.amount` del progetto) per evitare di ricalcolare
l'aggregato ad ogni lettura (usato anche da
`GET /api/stats/savings-progress`). È responsabilità del backend
aggiornarlo in una singola transazione insieme a ogni
`INSERT`/`DELETE` su `savings_contributions`, garantendo che non scenda
mai sotto 0 (vincolo `chk_savings_goals_current_nonnegative` a protezione
finale lato DB).

## Migrazioni future

Questo schema è la versione iniziale (v1) del progetto greenfield. Non
appena il backend sarà in sviluppo attivo, si raccomanda di introdurre uno
strumento di migrazioni versionate (es. **Alembic**, già naturale con
SQLAlchemy) invece di modificare `schema.sql` direttamente, per poter
tracciare e fare rollback delle modifiche allo schema senza perdita dati
in ambienti con dati reali.

## Rollback / reset locale

Poiché `schema.sql` esegue `DROP TABLE IF EXISTS` in testa, rieseguirlo
azzera **tutti i dati** del database (utile in sviluppo, pericoloso in
produzione). In un ambiente con dati reali, non rieseguire mai
`schema.sql` da zero: usare migrazioni incrementali.
