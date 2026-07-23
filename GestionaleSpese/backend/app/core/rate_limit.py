"""Lockout progressivo baseline sui tentativi di login falliti consecutivi.

DEVIAZIONE/ASSUNZIONE DOCUMENTATA: lo schema DB (di proprietà del Database
Manager, `database/schema.sql`) non prevede una tabella per tracciare i
tentativi di login falliti, e non è nello scope di questo agente modificare
`/database`. Questa è quindi una baseline anti-bruteforce IN-MEMORY,
per-processo: sufficiente per lo sviluppo locale e per un singolo worker,
ma NON persistente tra riavvii e NON condivisa tra più worker/istanze in
produzione. Per un deployment multi-worker servirebbe uno store condiviso
(Redis, o una tabella dedicata concordata col Database Manager) — da
rivalutare prima del rilascio in produzione.

Politica: dopo N tentativi falliti consecutivi per la stessa email
(normalizzata), l'account entra in lockout con durata crescente
(backoff esponenziale semplice, cap a 30 minuti). Un login riuscito
azzera il contatore.
"""
from __future__ import annotations

import threading
import time

from app.config import get_settings

settings = get_settings()

_LOCK = threading.Lock()
_FAILED_ATTEMPTS: dict[str, int] = {}
_LOCKED_UNTIL: dict[str, float] = {}

_MAX_LOCKOUT_SECONDS = 30 * 60


def _lockout_duration_seconds(attempt_count_over_threshold: int) -> int:
    base = settings.LOGIN_LOCKOUT_BASE_SECONDS
    duration = base * (2 ** max(attempt_count_over_threshold - 1, 0))
    return min(duration, _MAX_LOCKOUT_SECONDS)


def is_locked_out(key: str) -> tuple[bool, int]:
    """Ritorna (locked, retry_after_seconds)."""
    with _LOCK:
        locked_until = _LOCKED_UNTIL.get(key)
        if locked_until is None:
            return False, 0
        remaining = locked_until - time.monotonic()
        if remaining <= 0:
            _LOCKED_UNTIL.pop(key, None)
            return False, 0
        return True, int(remaining) + 1


def register_failed_attempt(key: str) -> None:
    with _LOCK:
        count = _FAILED_ATTEMPTS.get(key, 0) + 1
        _FAILED_ATTEMPTS[key] = count
        if count >= settings.LOGIN_LOCKOUT_THRESHOLD:
            over = count - settings.LOGIN_LOCKOUT_THRESHOLD + 1
            duration = _lockout_duration_seconds(over)
            _LOCKED_UNTIL[key] = time.monotonic() + duration


def register_successful_attempt(key: str) -> None:
    with _LOCK:
        _FAILED_ATTEMPTS.pop(key, None)
        _LOCKED_UNTIL.pop(key, None)


def reset_all() -> None:
    """Solo per i test."""
    with _LOCK:
        _FAILED_ATTEMPTS.clear()
        _LOCKED_UNTIL.clear()
