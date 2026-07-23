"""Hashing password (bcrypt via passlib) e gestione JWT (python-jose).

Regole di sicurezza applicate (auth-contract / password-policy del team):
- Le password non vengono MAI loggate né restituite in risposta, in
  nessuna forma (nemmeno hashate) tramite gli schemi Pydantic di output.
- Hashing con bcrypt (algoritmo one-way moderno), mai reversibile.
- JWT firmato HS256 con secret da variabile d'ambiente, mai hardcoded.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.config import get_settings

settings = get_settings()

# bcrypt tronca internamente a 72 byte: la password_policy impone un
# MINIMO di 12 caratteri ma anche un MASSIMO ragionevole (vedi
# validate_password_policy) per evitare input abusivi e restare entro il
# limite dell'algoritmo.
_pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

PASSWORD_MIN_LENGTH = 12
PASSWORD_MAX_LENGTH = 128

# Hash bcrypt fittizio (di una stringa costante, MAI una password reale) usato
# da auth_service.authenticate_user per eseguire comunque un confronto bcrypt
# quando l'utente non esiste, cosi' il tempo di risposta di "email inesistente"
# non e' distinguibile da quello di "password errata" (mitigazione enumerazione
# via timing side-channel).
DUMMY_PASSWORD_HASH = "$2b$12$GqVf/xJWiQ/Zq8hEt5TD5.1uj.Uqa1Bp5FzfWYelePKMnZ7hPeRrq"


def hash_password(plain_password: str) -> str:
    return _pwd_context.hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    try:
        return _pwd_context.verify(plain_password, password_hash)
    except (ValueError, TypeError):
        return False


def validate_password_policy(password: str) -> str | None:
    """Ritorna un messaggio di errore field-specific se la password non
    rispetta la policy, altrimenti None. Messaggio testuale stabile e
    condiviso col frontend (auth-contract): non deviare senza motivo.
    """
    if len(password) < PASSWORD_MIN_LENGTH:
        return f"La password deve contenere almeno {PASSWORD_MIN_LENGTH} caratteri."
    if len(password) > PASSWORD_MAX_LENGTH:
        return f"La password non può superare {PASSWORD_MAX_LENGTH} caratteri."
    return None


def create_access_token(subject: str, extra_claims: dict[str, Any] | None = None) -> tuple[str, int]:
    expires_delta = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    expire = datetime.now(timezone.utc) + expires_delta
    to_encode: dict[str, Any] = {"sub": subject, "exp": expire}
    if extra_claims:
        to_encode.update(extra_claims)
    token = jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return token, int(expires_delta.total_seconds())


def decode_access_token(token: str) -> dict[str, Any] | None:
    try:
        return jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
    except JWTError:
        return None


def normalize_email(email: str) -> str:
    """Normalizzazione esplicita richiesta prima della validazione/persistenza:
    trim + lowercase, per evitare duplicati logici (Foo@x.com vs foo@x.com).
    """
    return email.strip().lower()
