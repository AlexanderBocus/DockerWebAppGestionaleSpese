# API Contract — Gestionale Finanza Personale

Base URL: `/api`. Tutte le risposte JSON salvo dove indicato. Autenticazione: header `Authorization: Bearer <access_token>` per tutte le rotte tranne `auth/register` e `auth/login`.

Formato errore stabile:
```json
{ "detail": "messaggio generico", "field_errors": { "campo": "messaggio specifico" } }
```
`field_errors` è opzionale, presente solo per errori di validazione campo-specifici.

## Auth
### POST /api/auth/register
Request: `{ "email": string, "password": string, "password_confirmation": string, "full_name": string }`
- Valida secondo password policy (min 12 caratteri) e auth-contract.
- 201 → `{ "id": int, "email": string, "full_name": string }`
- 400 → field_errors per campi mancanti/non validi; messaggio generico se l'email è già registrata (nessuna enumerazione esplicita del motivo).

### POST /api/auth/login
Request: `{ "email": string, "password": string }`
- 200 → `{ "access_token": string, "token_type": "bearer", "expires_in": int }`
- 401 → `{ "detail": "Credenziali non valide" }` (stesso messaggio per email inesistente o password errata)
- 429 → dopo N tentativi falliti consecutivi, lockout progressivo (vedi security notes nel backend).

### GET /api/auth/me
- 200 → `{ "id": int, "email": string, "full_name": string, "created_at": string }`

## Categories
### GET /api/categories?type={income|expense|saving|recurring}
- 200 → `[ { "id", "type", "name", "icon", "color", "is_default", "user_id" } ]` (predefinite + personalizzate dell'utente)

### POST /api/categories
Request: `{ "type", "name", "icon", "color" }` → crea categoria personalizzata (user_id = utente corrente, is_default = false)

### PUT /api/categories/{id}
- Solo categorie personalizzate proprie. 403 se predefinita o di altro utente.

### DELETE /api/categories/{id}
- Solo categorie personalizzate proprie e non referenziate da transazioni attive con vincolo bloccante (o riassegnazione a categoria "Altro").

## Transactions (Entrate/Uscite)
### GET /api/transactions
Query: `start_date, end_date, category_id, type, page, page_size`
- 200 → `{ "items": [...], "total": int, "page": int, "page_size": int }`

### POST /api/transactions
Request: `{ "type": "income|expense", "category_id", "account_id"?, "amount": number>0, "description", "transaction_date" }`
- `account_id` opzionale: se omesso viene usato il conto predefinito dell'utente (creato automaticamente al primo utilizzo).
- Nella risposta: `account_id` e `receipt_path` (quest'ultimo di sola lettura, vedi "Allegati transazione").

### GET/PUT/DELETE /api/transactions/{id}
- Standard CRUD, solo risorse dell'utente corrente (403 altrimenti).
- L'eliminazione rimuove anche l'eventuale file allegato.

## Savings Goals (Progetti di risparmio)
### GET/POST /api/savings
Request POST: `{ "name", "category_id", "target_amount": number>0, "target_date" }`
- `current_amount` calcolato come somma dei contributi.

### GET/PUT/DELETE /api/savings/{id}

### GET/POST /api/savings/{id}/contributions
Request POST: `{ "amount": number (positivo=versamento, negativo=prelievo), "contribution_date", "note" }`
- Aggiorna `current_amount` del progetto; non può scendere sotto 0.

### DELETE /api/savings/{id}/contributions/{contribution_id}

## Recurring Payments (Pagamenti ricorsivi/abbonamenti)
### GET/POST /api/recurring
Request POST: `{ "name", "category_id", "amount", "frequency": "weekly|monthly|yearly|custom", "start_date", "end_date", "reminder_days", "savings_goal_id"? }`
- Calcola `next_due_date` in base a `frequency` e `start_date`.
- `savings_goal_id` opzionale: se valorizzato, ogni `mark-paid` registra anche un contributo di pari importo su quell'obiettivo di risparmio (es. "50€/mese verso Vacanza"). In PUT, `null`/`0` scollega l'obiettivo.

### GET/PUT/DELETE /api/recurring/{id}

### POST /api/recurring/{id}/mark-paid
Request: `{ "paid_date" }`
- Crea una `transaction` di tipo expense collegata, marca l'esecuzione corrente come `paid`, avanza `next_due_date`.

### GET /api/recurring/{id}/executions
- Storico esecuzioni (pending/paid/skipped).

## Storico / Filtri
Riusa `GET /api/transactions` con `start_date`, `end_date`, `category_id`, `type` come filtri combinabili. `type` accetta anche `all`.

## Report PDF
### GET /api/reports/pdf?start_date&end_date&category_id&type
- 200 → `application/pdf` (binary stream), contiene riepilogo periodo, elenco transazioni filtrate, totali per categoria.

## Statistiche
### GET /api/stats/summary?period=month|year&date=YYYY-MM(-DD)
- 200 → `{ "income_total", "expense_total", "balance", "period" }`

### GET /api/stats/by-category?type=income|expense&start_date&end_date
- 200 → `[ { "category_id", "category_name", "total", "percentage" } ]`

### GET /api/stats/trend?granularity=day|week|month&start_date&end_date
- 200 → `[ { "bucket": "YYYY-MM(-DD)", "income_total", "expense_total" } ]`

### GET /api/stats/savings-progress
- 200 → `[ { "savings_goal_id", "name", "target_amount", "current_amount", "progress_pct" } ]`

### GET /api/stats/insights?month=YYYY-MM
`month` opzionale (default: mese corrente).
- 200 → `{ "month", "comparison", "projection", "net_balance_trend", "top_expense_categories" }`
  - `comparison`: `{ "current": {income,expense,balance}, "previous": {...}, "income_delta_pct": number|null, "expense_delta_pct": number|null, "balance_delta" }` (delta % `null` quando il mese precedente è a zero)
  - `projection`: `{ "expense_so_far", "expense_projected", "days_elapsed", "days_in_month" }` (proiezione lineare sul ritmo di spesa)
  - `net_balance_trend`: `[ { "month": "YYYY-MM", "net", "cumulative" } ]` — ultimi 6 mesi, saldo netto cumulato
  - `top_expense_categories`: come `by-category`, massimo 5

## Budgets (limiti di spesa mensili per categoria)
Un solo budget per (utente, categoria); la categoria deve essere di tipo `expense`.
### GET /api/budgets?month=YYYY-MM
`month` opzionale (default: mese corrente) — determina il mese su cui è calcolato lo speso.
- 200 → `[ { "id", "user_id", "category_id", "category_name", "category_icon", "category_color", "amount", "spent", "remaining", "progress_pct", "status", "month", "created_at", "updated_at" } ]`
- `status`: `ok` (<80%), `warning` (80–100%), `over` (>100%)

### POST /api/budgets
- body `{ "category_id", "amount" }` → 201; 409 se la categoria ha già un budget

### PUT /api/budgets/{id}
- body `{ "amount" }` → 200 (la categoria non è modificabile: eliminare e ricreare)

### DELETE /api/budgets/{id}
- 204

## Accounts (conti / portafogli)
Il saldo non è memorizzato: `balance = initial_balance + entrate - uscite` del conto.
### GET /api/accounts
- 200 → `[ { "id", "user_id", "name", "type", "initial_balance", "is_default", "balance", "created_at", "updated_at" } ]`
- `type`: `cash|card|bank|other`. Il conto predefinito viene creato automaticamente ("Contante") al primo utilizzo.

### POST /api/accounts
- body `{ "name", "type", "initial_balance" }` → 201; 409 se il nome è già usato

### PUT /api/accounts/{id}
- body `{ "name"?, "type"?, "initial_balance"? }` → 200

### DELETE /api/accounts/{id}
- 204. Le transazioni del conto vengono riassegnate al conto predefinito.
- 400 se si tenta di eliminare il conto predefinito.

## Allegati transazione (foto scontrino)
Una immagine per transazione. I file risiedono su volume Docker, non nel DB;
`transactions.receipt_path` contiene il percorso relativo lato server.
### POST /api/transactions/{id}/receipt
- `multipart/form-data` con campo `file` (JPG/PNG/WEBP/HEIC, max 10 MB)
- 200 → transazione aggiornata (con `receipt_path`); 400 se formato non supportato / file vuoto / troppo grande

### GET /api/transactions/{id}/receipt
- 200 → binario dell'immagine (autenticato, solo il proprietario); 404 se assente

### DELETE /api/transactions/{id}/receipt
- 200 → transazione aggiornata con `receipt_path: null`

## Note di validazione condivise (frontend = backend)
- `amount` sempre > 0 lato transazioni/risparmio target; segno gestito da `type` o dal segno del contributo per i risparmi.
- Date in formato ISO 8601 (`YYYY-MM-DD`).
- Messaggi ed etichette dei campi devono coincidere testualmente tra frontend e backend (vedi auth-contract e form policy).
