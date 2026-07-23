# Backend — Gestionale Finanza Personale

API REST in **FastAPI + SQLAlchemy + PyMySQL**, allineata 1:1 allo schema
MySQL posseduto dal Database Manager (`../database/schema.sql`). Vedi
[`../docs/API_CONTRACT.md`](../docs/API_CONTRACT.md) per il contratto
completo che questo servizio implementa.

## Setup locale

### 1. Prerequisiti

- Python 3.11+ (sviluppato/testato con 3.12)
- XAMPP con MySQL/MariaDB avviato, database `gestionale_finanza` già
  creato e popolato con `../database/schema.sql` +
  `../database/seed_categories.sql` (vedi `../database/README.md`)

### 2. Ambiente virtuale e dipendenze

Da PowerShell, nella cartella `backend/`:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 3. Variabili d'ambiente

```powershell
Copy-Item .env.example .env
```

Poi modifica `.env` con le credenziali MySQL locali (utente `root` senza
password è il default XAMPP) e genera un `JWT_SECRET_KEY` robusto:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(64))"
```

**Non committare mai `.env` con segreti reali** (`.gitignore` lo esclude
già).

### 4. Migrazioni (Alembic)

Lo schema è posseduto dal Database Manager: il workflow raccomandato è
importare `../database/schema.sql` e `../database/seed_categories.sql`
via phpMyAdmin o `mysql` CLI (vedi `../database/README.md`), poi allineare
Alembic senza ri-eseguire la DDL:

```powershell
alembic stamp head
```

In alternativa, su un database MySQL/MariaDB **vuoto** (es. ambiente di
CI con accesso solo a un server MySQL, senza phpMyAdmin), la baseline
Alembic può creare lo schema direttamente (tabelle + i 6 trigger di
integrità — il seed delle categorie resta comunque a carico di
`seed_categories.sql`, non duplicato in Alembic):

```powershell
alembic upgrade head
```

Le migrazioni incrementali future (dopo la baseline `0001`) si generano con:

```powershell
alembic revision -m "descrizione modifica"
```

### 5. Avvio del server

```powershell
uvicorn app.main:app --reload --port 8000
```

L'API è servita su `http://127.0.0.1:8000/api`. Documentazione
interattiva auto-generata su `http://127.0.0.1:8000/docs`.

Verifica rapida:

```powershell
curl http://127.0.0.1:8000/api/health
```

### 6. Test

```powershell
pip install -r requirements.txt   # include pytest/httpx
pytest -q
```

I test usano **SQLite in-memory** (non serve un MySQL avviato) per poter
girare in isolamento; vedi la nota in `tests/conftest.py` sulle
implicazioni per i trigger DB (non presenti in SQLite, coperti a livello
applicativo dalla stessa validazione usata in produzione).

## Struttura

```
backend/
  app/
    main.py              # FastAPI app, CORS, wiring router + exception handler
    config.py             # Settings da variabili d'ambiente (.env)
    database.py            # Engine/Session SQLAlchemy (nessun create_all in prod)
    models/                # Modelli SQLAlchemy 1:1 con database/schema.sql
    schemas/                # Pydantic: validazione + shape risposta (API_CONTRACT.md)
    core/
      security.py           # Hash password (bcrypt), JWT (python-jose), password policy
      rate_limit.py          # Lockout progressivo login (baseline, in-memory)
      errors.py               # Formato errore stabile + traduzione eccezioni trigger DB
      deps.py                  # Dependency get_current_user (JWT Bearer)
    services/                  # Business logic (un modulo per dominio)
    routers/                    # Endpoint FastAPI, un modulo per area del contratto
  alembic/                       # Migrazioni (baseline 0001 = schema.sql)
  tests/                          # pytest (SQLite in-memory)
  requirements.txt
  .env.example
```

## Note di sicurezza applicate

- Password: hashing bcrypt (mai in chiaro, mai loggata), policy minimo 12
  caratteri, `password_confirmation` validata solo lato richiesta (mai
  persistita).
- Login: stesso messaggio (`"Credenziali non valide"`, HTTP 401) sia per
  email inesistente sia per password errata; lockout progressivo baseline
  dopo N tentativi falliti consecutivi (vedi `core/rate_limit.py` per i
  limiti noti di questa implementazione in-memory).
- Registrazione: messaggio generico (`"Impossibile completare la
  registrazione."`, HTTP 400) se l'email è già in uso — non rivela il
  motivo esatto.
- Autorizzazione: ogni risorsa utente-scoped (transazioni, risparmi,
  ricorrenti, categorie personalizzate) è filtrata per `user_id` dal JWT;
  l'accesso a risorse di altri utenti risponde 403/404 in modo coerente
  con `API_CONTRACT.md`, senza rivelare se la risorsa esiste.
- Le eccezioni sollevate dai 6 trigger DB di `database/schema.sql`
  (`SIGNAL SQLSTATE '45000'`) sono intercettate e tradotte nel formato
  errore stabile (400, `field_errors.category_id`) invece di propagare
  come 500 — vedi `core/errors.py::translate_db_error`. In condizioni
  normali questa è difesa in profondità: la validazione primaria
  (`services/category_service.py::validate_category_for_use`) avviene
  PRIMA di ogni scrittura su transactions/savings_goals/recurring_payments.
