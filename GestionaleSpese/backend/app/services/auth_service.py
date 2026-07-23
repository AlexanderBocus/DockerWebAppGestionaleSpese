from __future__ import annotations

from fastapi import status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.core.rate_limit import is_locked_out, register_failed_attempt, register_successful_attempt
from app.core.security import DUMMY_PASSWORD_HASH, create_access_token, hash_password, normalize_email, verify_password
from app.models.user import User
from app.schemas.auth import LoginRequest, RegisterRequest

# Messaggi generici e stabili (auth-contract): non enumerare mai
# l'esistenza di un account, né in registrazione né in login.
_GENERIC_REGISTER_ERROR = "Impossibile completare la registrazione."
_GENERIC_LOGIN_ERROR = "Credenziali non valide"  # testo esatto da API_CONTRACT.md, senza punto finale


def register_user(db: Session, payload: RegisterRequest) -> User:
    email = normalize_email(payload.email)
    existing = db.scalar(select(User).where(User.email == email))
    if existing is not None:
        # Messaggio generico: non rivela che l'email è già registrata.
        raise AppError(status_code=status.HTTP_400_BAD_REQUEST, detail=_GENERIC_REGISTER_ERROR)

    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, payload: LoginRequest, client_key: str) -> tuple[str, int]:
    email = normalize_email(payload.email)
    lockout_key = email if not client_key else f"{email}|{client_key}"

    locked, retry_after = is_locked_out(lockout_key)
    if locked:
        raise AppError(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Troppi tentativi falliti. Riprova tra {retry_after} secondi.",
        )

    user = db.scalar(select(User).where(User.email == email))
    # Confronto eseguito anche se l'utente non esiste, contro un hash
    # fittizio costante (DUMMY_PASSWORD_HASH), per ridurre la differenza di
    # tempo di risposta tra i due casi ed evitare enumerazione via timing.
    password_ok = verify_password(payload.password, user.password_hash if user else DUMMY_PASSWORD_HASH)

    if user is None or not password_ok:
        register_failed_attempt(lockout_key)
        raise AppError(status_code=status.HTTP_401_UNAUTHORIZED, detail=_GENERIC_LOGIN_ERROR)

    register_successful_attempt(lockout_key)
    token, expires_in = create_access_token(subject=str(user.id))
    return token, expires_in
