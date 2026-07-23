"""Engine/Session SQLAlchemy.

IMPORTANTE: i modelli in `app/models` NON creano lo schema (niente
`Base.metadata.create_all` in produzione): le tabelle sono possedute e
gestite dal Database Manager tramite `database/schema.sql` +
`database/seed_categories.sql`. I modelli qui rispecchiano 1:1 nomi
tabella/colonna dello schema esistente e servono solo per l'accesso dati.
"""
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import get_settings

settings = get_settings()

engine = create_engine(
    settings.sqlalchemy_database_url,
    pool_pre_ping=True,
    pool_recycle=280,
    future=True,
)

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
