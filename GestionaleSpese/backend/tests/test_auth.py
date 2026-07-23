from app.config import get_settings


def test_register_success(client):
    payload = {
        "email": "nuovo@example.com",
        "password": "PasswordSicura123",
        "password_confirmation": "PasswordSicura123",
        "full_name": "Mario Rossi",
    }
    resp = client.post("/api/auth/register", json=payload)
    assert resp.status_code == 201
    body = resp.json()
    assert body["email"] == "nuovo@example.com"
    assert body["full_name"] == "Mario Rossi"
    assert "password" not in body
    assert "password_hash" not in body


def test_register_password_too_short_returns_field_error(client):
    payload = {
        "email": "corto@example.com",
        "password": "corta123",
        "password_confirmation": "corta123",
        "full_name": "Utente",
    }
    resp = client.post("/api/auth/register", json=payload)
    assert resp.status_code == 400
    body = resp.json()
    assert "detail" in body
    assert "field_errors" in body
    assert "password" in body["field_errors"]


def test_register_password_mismatch_returns_field_error(client):
    payload = {
        "email": "mismatch@example.com",
        "password": "PasswordSicura123",
        "password_confirmation": "PasswordDiversa123",
        "full_name": "Utente",
    }
    resp = client.post("/api/auth/register", json=payload)
    assert resp.status_code == 400
    body = resp.json()
    assert "password_confirmation" in body["field_errors"]


def test_register_duplicate_email_generic_message(client):
    payload = {
        "email": "duplicato@example.com",
        "password": "PasswordSicura123",
        "password_confirmation": "PasswordSicura123",
        "full_name": "Utente Uno",
    }
    first = client.post("/api/auth/register", json=payload)
    assert first.status_code == 201

    payload["full_name"] = "Utente Due"
    second = client.post("/api/auth/register", json=payload)
    assert second.status_code == 400
    body = second.json()
    # Messaggio generico, non deve rivelare che l'email esiste già.
    assert body["detail"] == "Impossibile completare la registrazione."
    assert "field_errors" not in body or body.get("field_errors") is None


def test_login_success_returns_access_token(client, auth_headers):
    headers = auth_headers("login-ok@example.com", "PasswordSicura123")
    assert headers["Authorization"].startswith("Bearer ")

    me_resp = client.get("/api/auth/me", headers=headers)
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "login-ok@example.com"


def test_login_wrong_password_and_nonexistent_email_same_message(client):
    register_payload = {
        "email": "esiste@example.com",
        "password": "PasswordSicura123",
        "password_confirmation": "PasswordSicura123",
        "full_name": "Utente",
    }
    client.post("/api/auth/register", json=register_payload)

    wrong_password_resp = client.post(
        "/api/auth/login", json={"email": "esiste@example.com", "password": "PasswordSbagliata999"}
    )
    nonexistent_resp = client.post(
        "/api/auth/login", json={"email": "non-esiste@example.com", "password": "QualsiasiPassword123"}
    )

    assert wrong_password_resp.status_code == 401
    assert nonexistent_resp.status_code == 401
    assert wrong_password_resp.json()["detail"] == nonexistent_resp.json()["detail"] == "Credenziali non valide"


def test_login_lockout_after_threshold(client):
    settings = get_settings()
    register_payload = {
        "email": "lockout@example.com",
        "password": "PasswordSicura123",
        "password_confirmation": "PasswordSicura123",
        "full_name": "Utente",
    }
    client.post("/api/auth/register", json=register_payload)

    # Le prime LOGIN_LOCKOUT_THRESHOLD richieste falliscono normalmente con
    # 401 (registrano il tentativo fallito); il lockout scatta a partire
    # dal tentativo successivo al raggiungimento della soglia.
    last_resp = None
    for _ in range(settings.LOGIN_LOCKOUT_THRESHOLD):
        last_resp = client.post(
            "/api/auth/login", json={"email": "lockout@example.com", "password": "Sbagliata999999"}
        )
        assert last_resp.status_code == 401

    locked_resp = client.post(
        "/api/auth/login", json={"email": "lockout@example.com", "password": "Sbagliata999999"}
    )
    assert locked_resp.status_code == 429

    # Anche con la password corretta, durante il lockout resta bloccato.
    still_locked = client.post(
        "/api/auth/login", json={"email": "lockout@example.com", "password": "PasswordSicura123"}
    )
    assert still_locked.status_code == 429


def test_get_me_without_token_is_unauthorized(client):
    resp = client.get("/api/auth/me")
    assert resp.status_code == 401
