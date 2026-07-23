# Project Brief — Gestionale Finanza Personale

## Inputs
- **Linguaggio/Stack**: Frontend React Native (Expo) · Backend Python (FastAPI) · Database MySQL su XAMPP
- **Nome progetto**: Gestionale Finanza Personale
- **Scopo**: App mobile per la gestione delle finanze personali: entrate/uscite, progetti di risparmio, pagamenti ricorrenti, storico transazioni, report PDF, grafici/statistiche.
- **Modalità**: greenfield (repository vuoto)

## Funzionalità richieste
1. Login e registrazione
2. CRUD Entrate/Uscite con categorie predefinite e personalizzabili
3. CRUD Progetti di risparmio con categorie predefinite e personalizzabili
4. CRUD Pagamenti ricorsivi (abbonamenti) con categorie predefinite e personalizzabili
5. Storico transazioni filtrabile per periodo, categoria e tipo
6. Download resoconto in PDF
7. Grafici e statistiche personalizzabili
8. Database relazionale su XAMPP (MySQL)

## Decisioni architetturali (orchestrator)
- **Backend**: FastAPI + SQLAlchemy ORM + PyMySQL/mysqlclient driver, autenticazione JWT (python-jose), hashing password con bcrypt (passlib), generazione PDF con ReportLab.
- **Frontend**: React Native con Expo, React Navigation, Axios per le chiamate API, Context API + hook custom per lo stato, `react-native-chart-kit` (o `victory-native`) per i grafici, `expo-file-system` + `expo-sharing` per il download/apertura del PDF ricevuto dal backend.
- **Database**: MySQL relazionale servito da XAMPP, gestito con script SQL versionati in `/database`.
- **Boundary dei ruoli**:
  - Database Manager possiede `/database` (schema, seed categorie predefinite, indici).
  - Backend possiede `/backend` (API REST, business logic, auth, PDF, statistiche).
  - Frontend possiede `/frontend` (app React Native, tutte le schermate e lo stato client).
  - Debugger revisiona i punti di integrazione frontend↔backend↔database.
  - Security Agent revisiona autenticazione, validazione input, gestione file/PDF, secrets.

## Contratto dati condiviso (entità)
- `users`: id, email (univoco), password_hash, full_name, created_at
- `categories`: id, user_id (NULL = predefinita/globale), type (income|expense|saving|recurring), name, icon, color, is_default, created_at
- `transactions`: id, user_id, category_id, type (income|expense), amount, description, transaction_date, created_at, updated_at
- `savings_goals`: id, user_id, category_id, name, target_amount, current_amount, target_date, status, created_at, updated_at
- `savings_contributions`: id, savings_goal_id, amount, contribution_date, note, created_at
- `recurring_payments`: id, user_id, category_id, name, amount, frequency (weekly|monthly|yearly|custom), start_date, next_due_date, end_date, is_active, reminder_days, created_at, updated_at
- `recurring_payment_executions`: id, recurring_payment_id, transaction_id (NULL finché non pagato), due_date, paid_date, status (pending|paid|skipped)

Le categorie predefinite sono seedate con `user_id = NULL` e `is_default = true` per ciascun `type`; l'utente può crearne di personalizzate con `user_id` valorizzato. Solo le categorie personalizzate possono essere modificate/eliminate dall'utente proprietario.

Vedi [API_CONTRACT.md](./API_CONTRACT.md) per il contratto REST completo che backend e frontend devono rispettare senza deviazioni non concordate.

## Policy applicate
- Auth contract, password policy (min 12 caratteri), auth flows e security checklist del team-orchestrator (login/registrazione sono flussi security-sensitive).
- MFA/lockout: non richiesto esplicitamente dall'utente in questa fase — si applica solo il rate-limiting/lockout progressivo sui tentativi di login falliti come baseline di sicurezza minima (nessuna MFA a due fattori nello scope iniziale).
- Errori di autenticazione stabili e non-enumeranti (non rivelare se un'email esiste già, se non nel caso di registrazione dove il messaggio deve restare generico: "Impossibile completare la registrazione").
