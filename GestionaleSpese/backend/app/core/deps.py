from fastapi import Depends, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.core.security import decode_access_token
from app.database import get_db
from app.models.user import User

_bearer_scheme = HTTPBearer(auto_error=False)

_AUTH_ERROR = AppError(status_code=status.HTTP_401_UNAUTHORIZED, detail="Non autenticato o token non valido.")


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or not credentials.credentials:
        raise _AUTH_ERROR
    payload = decode_access_token(credentials.credentials)
    if not payload or "sub" not in payload:
        raise _AUTH_ERROR
    try:
        user_id = int(payload["sub"])
    except (TypeError, ValueError):
        raise _AUTH_ERROR
    user = db.get(User, user_id)
    if user is None:
        raise _AUTH_ERROR
    return user
