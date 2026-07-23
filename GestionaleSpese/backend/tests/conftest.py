"""Fixture pytest condivise.

NOTA: i test usano SQLite in-memory invece di MySQL/XAMPP per essere
eseguibili senza un server MySQL disponibile in CI/locale. Le tabelle
vengono create direttamente da `Base.metadata` (non da Alembic/schema.sql),
quindi i 6 trigger di integrità (`SIGNAL SQLSTATE '45000'`) definiti in
`database/schema.sql` NON sono presenti in questo ambiente di test: la
copertura di quella difesa-in-profondità è verificata dalla validazione
esplicita lato service layer (`validate_category_for_use`), che è la
stessa logica invocata prima di ogni scrittura. La traduzione dell'errore
DB (`app/core/errors.py::translate_db_error`) andrebbe verificata anche
con un vero MySQL/MariaDB (XAMPP) come test di integrazione separato,
fuori dallo scope di questa suite.
"""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.rate_limit import reset_all as reset_rate_limit
from app.database import Base, get_db
from app.main import app
from app.models.category import Category

TEST_DATABASE_URL = "sqlite:///:memory:"

engine = create_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)


def _override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = _override_get_db


@pytest.fixture(autouse=True)
def _reset_db_and_rate_limit():
    Base.metadata.create_all(bind=engine)
    reset_rate_limit()
    yield
    reset_rate_limit()
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def db_session():
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def seed_categories(db_session):
    """Seed minimale delle categorie predefinite (equivalente di
    database/seed_categories.sql) per i type usati nei test.
    """
    categories = [
        Category(user_id=None, type="income", name="Stipendio", icon="cash", color="#2E7D32", is_default=True),
        Category(user_id=None, type="expense", name="Spesa", icon="cart", color="#F4511E", is_default=True),
        Category(user_id=None, type="expense", name="Altro", icon="dots", color="#78909C", is_default=True),
        Category(user_id=None, type="saving", name="Vacanze", icon="plane", color="#0277BD", is_default=True),
        Category(user_id=None, type="recurring", name="Streaming", icon="play", color="#C62828", is_default=True),
    ]
    db_session.add_all(categories)
    db_session.commit()
    for c in categories:
        db_session.refresh(c)
    return {c.name: c for c in categories}


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def auth_headers(client):
    def _register_and_login(email: str = "user@example.com", password: str = "SuperSegreta123") -> dict:
        register_payload = {
            "email": email,
            "password": password,
            "password_confirmation": password,
            "full_name": "Utente di Test",
        }
        resp = client.post("/api/auth/register", json=register_payload)
        assert resp.status_code == 201, resp.text
        login_resp = client.post("/api/auth/login", json={"email": email, "password": password})
        assert login_resp.status_code == 200, login_resp.text
        token = login_resp.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    return _register_and_login
