"""Formato errore stabile condiviso con il frontend (vedi API_CONTRACT.md):

    { "detail": "messaggio generico", "field_errors": { "campo": "..." } }

`field_errors` è opzionale e presente solo per errori di validazione
campo-specifici.
"""
from __future__ import annotations

import logging
import re
from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import DBAPIError, IntegrityError

logger = logging.getLogger("app.errors")

# Codice MySQL per SIGNAL SQLSTATE '45000' (eccezione utente sollevata dai
# trigger di integrità applicativa in database/schema.sql).
MYSQL_SIGNAL_ERROR_CODE = 1644


class AppError(Exception):
    """Errore applicativo con status HTTP e formato risposta stabile."""

    def __init__(
        self,
        status_code: int,
        detail: str,
        field_errors: dict[str, str] | None = None,
    ) -> None:
        self.status_code = status_code
        self.detail = detail
        self.field_errors = field_errors
        super().__init__(detail)


def _error_body(detail: str, field_errors: dict[str, str] | None = None) -> dict[str, Any]:
    body: dict[str, Any] = {"detail": detail}
    if field_errors:
        body["field_errors"] = field_errors
    return body


# Messaggi noti sollevati dai trigger DB (database/schema.sql) -> mappatura
# in un errore 400 field-scoped, senza propagare come 500. Questa è difesa
# in profondità: i service layer validano già esplicitamente PRIMA di
# arrivare a toccare il DB (vedi services/*), quindi in condizioni normali
# questo handler non dovrebbe mai scattare.
_TRIGGER_MESSAGE_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"category\.type non coerente"), "Il tipo della categoria selezionata non è compatibile con questa operazione."),
    (re.compile(r"category\.type deve essere saving"), "La categoria selezionata non è una categoria di risparmio."),
    (re.compile(r"category\.type deve essere recurring"), "La categoria selezionata non è una categoria per pagamenti ricorrenti."),
    (re.compile(r"category non appartiene allo user"), "Categoria non trovata o non accessibile."),
]


def _extract_signal_message(exc: DBAPIError) -> str | None:
    orig = getattr(exc, "orig", None)
    args = getattr(orig, "args", None)
    if not args:
        return None
    # PyMySQL: args = (error_code, message)
    if len(args) >= 2 and args[0] == MYSQL_SIGNAL_ERROR_CODE:
        return str(args[1])
    return None


def translate_db_error(exc: DBAPIError) -> AppError:
    message = _extract_signal_message(exc)
    if message:
        for pattern, friendly in _TRIGGER_MESSAGE_PATTERNS:
            if pattern.search(message):
                return AppError(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=friendly,
                    field_errors={"category_id": friendly},
                )
        return AppError(status_code=status.HTTP_400_BAD_REQUEST, detail="Operazione non valida: vincolo di integrità dati non rispettato.")
    # Altri errori di integrità (es. FK RESTRICT su DELETE non intercettata
    # a monte dal service layer) -> 409 generico invece di 500.
    if isinstance(exc, IntegrityError):
        return AppError(
            status_code=status.HTTP_409_CONFLICT,
            detail="Impossibile completare l'operazione: la risorsa è referenziata da altri dati.",
        )
    return AppError(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Errore interno del server.")


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def app_error_handler(_: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(status_code=exc.status_code, content=_error_body(exc.detail, exc.field_errors))

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
        field_errors: dict[str, str] = {}
        for error in exc.errors():
            loc = [str(part) for part in error["loc"] if part not in ("body", "query", "path")]
            field = ".".join(loc) if loc else "_"
            # Non sovrascrivere se già presente un messaggio per lo stesso campo
            field_errors.setdefault(field, error.get("msg", "Valore non valido."))
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content=_error_body("Dati non validi.", field_errors or None),
        )

    @app.exception_handler(DBAPIError)
    async def db_error_handler(_: Request, exc: DBAPIError) -> JSONResponse:
        app_error = translate_db_error(exc)
        if app_error.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR:
            logger.exception("Errore DB non gestito", exc_info=exc)
        return JSONResponse(status_code=app_error.status_code, content=_error_body(app_error.detail, app_error.field_errors))

    @app.exception_handler(Exception)
    async def unhandled_error_handler(_: Request, exc: Exception) -> JSONResponse:
        logger.exception("Errore non gestito", exc_info=exc)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=_error_body("Errore interno del server."),
        )
