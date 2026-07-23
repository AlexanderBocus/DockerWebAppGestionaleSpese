# Gestionale Finanza Personale

Applicazione web per la gestione delle finanze personali: entrate e uscite, conti
multipli, budget mensili, obiettivi di risparmio, pagamenti ricorrenti e report.

Tutto lo stack gira con **Docker Compose**: database MariaDB, backend **FastAPI**
(Python) e webapp **React Native Web** (Expo) servita come sito statico da nginx.

---

## Funzionalità

**Movimenti e organizzazione**
- Entrate e uscite con categorie predefinite e personalizzabili (icona e colore)
- **Conti/portafogli multipli** (contante, carta, conto corrente) con saldo calcolato per conto
- **Allegati foto** agli scontrini, con anteprima
- Storico con filtri per tipo e periodo, ed export **PDF** dei movimenti

**Pianificazione**
- **Budget mensili per categoria** con barra di avanzamento e stato *ok / in avvicinamento / sforato*
- **Obiettivi di risparmio** con versamenti e prelievi
- **Pagamenti ricorrenti** (settimanali, mensili, annuali) con storico delle esecuzioni,
  collegabili a un obiettivo di risparmio per alimentarlo automaticamente a ogni pagamento

**Dashboard**
- Riepilogo del mese (entrate, uscite, saldo)
- Confronto **mese su mese** con variazioni percentuali
- **Proiezione della spesa di fine mese** sul ritmo corrente
- **Saldo netto cumulato** degli ultimi 6 mesi
- Top 5 categorie di spesa, distribuzione per categoria e andamento nel tempo

**Altro**
- Autenticazione JWT con protezione anti-bruteforce sul login
- **Tema chiaro/scuro** con scelta persistita

---

## Avvio rapido

Serve **Docker Desktop** installato e avviato.

### 1. Configurazione (solo la prima volta)

Il file `.env` contiene le credenziali e **non è incluso nel repository**.
Copia il modello e imposta valori tuoi:

```bash
cp .env.example .env
```

> Su Windows, `avvia.bat` lo crea da solo con password casuali sicure se manca:
> in quel caso puoi saltare questo passaggio.

Genera valori robusti per `DB_ROOT_PASSWORD`, `DB_PASSWORD` e `JWT_SECRET_KEY`, ad esempio:

```bash
python -c "import secrets; print(secrets.token_urlsafe(64))"
```

### 2. Avvio

**Windows** — doppio click su **`avvia.bat`**: verifica Docker (lo apre se serve),
crea il `.env` se manca, costruisce i container e apre il browser.

**Qualsiasi sistema** — da terminale:

```bash
docker compose up -d --build
```

Poi apri **http://localhost:3000** e registra il tuo account.

---

## Servizi

| Servizio | Descrizione | Porta host |
|---|---|---|
| `db` | MariaDB; schema e categorie predefinite importati al primo avvio | 3307 → 3306 |
| `backend` | API REST FastAPI — documentazione interattiva su `/docs` | 8000 |
| `frontend` | Webapp statica (React Native Web) servita da nginx | 3000 |

I dati persistono in due volumi Docker, che sopravvivono a riavvii e ricostruzioni:
- `db_data` — database
- `uploads_data` — foto degli scontrini

---

## Struttura del progetto

```
.
├── docker-compose.yml        # orchestrazione dei tre servizi
├── avvia.bat                 # avvio con un click (Windows)
├── .env.example              # modello di configurazione
└── GestionaleSpese/
    ├── backend/              # FastAPI: API, modelli, servizi, migrazioni Alembic
    ├── frontend/             # Expo / React Native Web
    ├── database/             # schema.sql + seed delle categorie
    └── docs/                 # API_CONTRACT.md, PROJECT_BRIEF.md
```

---

## Evoluzione del database

Lo schema iniziale viene creato da `database/schema.sql` al primo avvio di un
database vuoto. Le modifiche successive sono gestite da **migrazioni Alembic**
incrementali (`backend/alembic/versions/`).

All'avvio il backend decide da solo cosa fare:
- database appena creato dallo schema → allinea Alembic (`stamp`);
- database già tracciato → applica le migrazioni mancanti (`upgrade`).

Non serve alcun intervento manuale: aggiornando il progetto, le nuove migrazioni
vengono applicate al riavvio **senza perdere i dati esistenti**.

---

## Comandi utili

```bash
docker compose down            # ferma tutto (i dati restano nei volumi)
docker compose up -d --build   # ricostruisce e riavvia
docker compose logs -f backend # log del backend in tempo reale
```

---

## Note

- **Credenziali**: `.env` è escluso dal versionamento (`.gitignore`). Le password di
  un ambiente locale non vanno riutilizzate in un deploy esposto pubblicamente; per
  la produzione imposta `ENVIRONMENT=production`, che rifiuta l'avvio con una
  `JWT_SECRET_KEY` debole o lasciata al valore di default.
- **Mobile**: il frontend è compilato come sito statico (`expo export --platform web`)
  al build dell'immagine. Per lo sviluppo nativo (Expo Go, simulatori) vedi
  `GestionaleSpese/frontend/README.md`.
- **API**: il contratto degli endpoint è documentato in `GestionaleSpese/docs/API_CONTRACT.md`;
  con i container attivi è disponibile anche la documentazione interattiva su
  http://localhost:8000/docs.
