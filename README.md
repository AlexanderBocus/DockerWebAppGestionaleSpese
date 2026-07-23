# DockerGestionaleSpese

Contiene il progetto **Gestionale Finanza Personale** (cartella `GestionaleSpese/`) più tutto il necessario per avviarlo con Docker: database MySQL/MariaDB, backend FastAPI e webapp (build web dell'app React Native, servita come sito statico).

## Avvio con un click

Fai doppio click su **`avvia.bat`**. Lo script:
1. verifica che Docker Desktop sia installato e avviato (lo apre da solo se serve);
2. costruisce e avvia i container (`docker compose up -d --build`);
3. attende che la webapp sia pronta e la apre automaticamente nel browser su `http://localhost:3000`.

Richiede **Docker Desktop** installato e in esecuzione su Windows.

## Servizi

| Servizio | Descrizione | Porta host |
|---|---|---|
| `db` | MariaDB, schema e categorie predefinite importati automaticamente al primo avvio | 3307 → 3306 |
| `backend` | API FastAPI (Python) | 8000 |
| `frontend` | Webapp (build statica React Native Web, servita da nginx) | 3000 |

I dati del database sono persistiti in un volume Docker (`db_data`): si mantengono tra un riavvio e l'altro dei container.

## Comandi utili (facoltativi)

Da questa cartella, in un terminale:
- `docker compose down` — ferma tutto.
- `docker compose up -d --build` — riavvia (equivalente a `avvia.bat` senza apertura automatica del browser).
- `docker compose logs -f backend` — log del backend in tempo reale.

## Note

- Le credenziali generate in `.env` (password database, chiave JWT) sono pensate solo per uso locale: non riutilizzarle in un ambiente esposto pubblicamente.
- `frontend/` viene compilato come sito statico al build dell'immagine Docker (`expo export --platform web`): per lo sviluppo mobile nativo (Expo Go, simulatore) continua a valere quanto descritto in `GestionaleSpese/frontend/README.md`.
