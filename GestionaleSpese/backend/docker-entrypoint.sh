#!/bin/sh
set -e

echo "Attendo che il database sia raggiungibile..."
python - <<'PY'
import sys
import time

import pymysql

from app.config import get_settings

settings = get_settings()

for attempt in range(1, 31):
    try:
        conn = pymysql.connect(
            host=settings.DB_HOST,
            port=settings.DB_PORT,
            user=settings.DB_USER,
            password=settings.DB_PASSWORD,
            database=settings.DB_NAME,
            connect_timeout=3,
        )
        conn.close()
        print("Database raggiungibile.")
        break
    except Exception as exc:  # noqa: BLE001 - retry loop di avvio, non logica applicativa
        print(f"Database non ancora pronto ({exc}); tentativo {attempt}/30...")
        time.sleep(2)
else:
    sys.exit("Database non raggiungibile dopo 60 secondi, interrompo l'avvio.")
PY

# Strategia migrazioni:
#  - DB appena creato da MySQL init (schema.sql già applicato, nessuna
#    tabella `alembic_version`): allineiamo Alembic con `stamp head` — le
#    tabelle esistono già, non vanno ricreate.
#  - DB già tracciato da Alembic (tabella `alembic_version` presente):
#    applichiamo le migrazioni incrementali con `upgrade head`.
ALEMBIC_MODE=$(python - <<'PY'
from sqlalchemy import create_engine, inspect

from app.config import get_settings

settings = get_settings()
engine = create_engine(settings.sqlalchemy_database_url)
print("upgrade" if inspect(engine).has_table("alembic_version") else "stamp")
PY
)

if [ "$ALEMBIC_MODE" = "upgrade" ]; then
    echo "DB già tracciato da Alembic: applico le migrazioni (alembic upgrade head)..."
    alembic upgrade head
else
    echo "DB provisionato da schema.sql: allineo Alembic (alembic stamp head)..."
    alembic stamp head
fi

echo "Avvio uvicorn..."
exec uvicorn app.main:app --host 0.0.0.0 --port 8000
