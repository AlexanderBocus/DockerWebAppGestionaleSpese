from __future__ import annotations

from pathlib import Path

from fastapi import status
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.errors import AppError
from app.models.transaction import Transaction
from app.models.user import User
from app.services.transaction_service import get_owned_transaction

# Limite volutamente conservativo: uno scontrino fotografato sta ampiamente
# sotto questa soglia anche a qualità alta.
MAX_RECEIPT_BYTES = 10 * 1024 * 1024  # 10 MB

# Whitelist: l'estensione salvata su disco deriva SOLO da questa mappa, mai
# dal nome file inviato dal client (evita estensioni arbitrarie/eseguibili).
_ALLOWED_TYPES: dict[str, str] = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/heic": ".heic",
    "image/heif": ".heif",
}

_MEDIA_TYPE_BY_EXT: dict[str, str] = {
    ".jpg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".heic": "image/heic",
    ".heif": "image/heif",
}


def _base_dir() -> Path:
    return Path(get_settings().UPLOADS_DIR)


def _resolve(relative_path: str) -> Path:
    """Risolve un percorso relativo dentro UPLOADS_DIR, rifiutando qualsiasi
    tentativo di uscire dalla cartella base (path traversal).
    """
    base = _base_dir().resolve()
    resolved = (base / relative_path).resolve()
    if base not in resolved.parents and resolved != base:
        raise AppError(status_code=status.HTTP_400_BAD_REQUEST, detail="Percorso allegato non valido.")
    return resolved


def delete_receipt_file(relative_path: str | None) -> None:
    """Rimuove il file dell'allegato se presente. Non solleva se manca."""
    if not relative_path:
        return
    try:
        _resolve(relative_path).unlink(missing_ok=True)
    except (AppError, OSError):
        # La pulizia del file non deve mai far fallire l'operazione utente.
        pass


def save_receipt(
    db: Session, user: User, transaction_id: int, content: bytes, content_type: str | None
) -> Transaction:
    transaction = get_owned_transaction(db, user, transaction_id)

    normalized = (content_type or "").split(";")[0].strip().lower()
    extension = _ALLOWED_TYPES.get(normalized)
    if extension is None:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Formato immagine non supportato. Usa JPG, PNG, WEBP o HEIC.",
            field_errors={"file": "Formato non supportato."},
        )
    if not content:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Il file caricato è vuoto.",
            field_errors={"file": "File vuoto."},
        )
    if len(content) > MAX_RECEIPT_BYTES:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Immagine troppo grande: il limite è 10 MB.",
            field_errors={"file": "File troppo grande (max 10 MB)."},
        )

    # Una ricevuta per transazione: l'eventuale precedente (anche con
    # estensione diversa) viene rimossa prima di scrivere la nuova.
    delete_receipt_file(transaction.receipt_path)

    relative_path = f"receipts/{user.id}/{transaction.id}{extension}"
    destination = _resolve(relative_path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(content)

    transaction.receipt_path = relative_path
    db.add(transaction)
    db.commit()
    db.refresh(transaction)
    return transaction


def get_receipt_file(db: Session, user: User, transaction_id: int) -> tuple[Path, str]:
    """Restituisce (percorso_assoluto, media_type) dell'allegato."""
    transaction = get_owned_transaction(db, user, transaction_id)
    if not transaction.receipt_path:
        raise AppError(status_code=status.HTTP_404_NOT_FOUND, detail="Nessun allegato per questa transazione.")
    path = _resolve(transaction.receipt_path)
    if not path.is_file():
        raise AppError(status_code=status.HTTP_404_NOT_FOUND, detail="File allegato non trovato.")
    media_type = _MEDIA_TYPE_BY_EXT.get(path.suffix.lower(), "application/octet-stream")
    return path, media_type


def delete_receipt(db: Session, user: User, transaction_id: int) -> Transaction:
    transaction = get_owned_transaction(db, user, transaction_id)
    delete_receipt_file(transaction.receipt_path)
    transaction.receipt_path = None
    db.add(transaction)
    db.commit()
    db.refresh(transaction)
    return transaction
