"""Configurazione applicativa letta da variabili d'ambiente (.env).

Nessun segreto è hardcoded: tutto arriva da os.environ / file .env (vedi
`.env.example`). `DATABASE_URL`, se presente, ha priorità sui campi DB_*.
"""
from functools import lru_cache
from typing import List

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Valore placeholder di sviluppo per JWT_SECRET_KEY: non deve MAI raggiungere
# un ambiente di produzione (vedi .env.example e Settings.check_production_secrets).
_DEV_ONLY_JWT_SECRET = "CHANGE_ME_DEV_ONLY_NOT_FOR_PRODUCTION"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Database
    DB_HOST: str = "127.0.0.1"
    DB_PORT: int = 3306
    DB_USER: str = "root"
    DB_PASSWORD: str = ""
    DB_NAME: str = "gestionale_finanza"
    DATABASE_URL: str | None = None

    # JWT
    JWT_SECRET_KEY: str = "CHANGE_ME_DEV_ONLY_NOT_FOR_PRODUCTION"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # Login lockout (baseline anti-bruteforce)
    LOGIN_LOCKOUT_THRESHOLD: int = 5
    LOGIN_LOCKOUT_BASE_SECONDS: int = 30

    # CORS
    CORS_ORIGINS: str = "http://localhost:19006,http://localhost:8081"

    # Cartella dove vengono salvati gli allegati (foto scontrini). In Docker
    # è montata su un volume dedicato per sopravvivere ai riavvii.
    UPLOADS_DIR: str = "/app/uploads"

    ENVIRONMENT: str = "development"

    @model_validator(mode="after")
    def check_production_secrets(self) -> "Settings":
        """Fail-fast in produzione se JWT_SECRET_KEY e' rimasto il
        placeholder di sviluppo o e' comunque troppo debole: un secret noto/
        pubblico (presente in .env.example) permetterebbe a chiunque di
        forgiare token JWT validi per qualsiasi utente.
        """
        if self.ENVIRONMENT.strip().lower() in {"production", "prod"}:
            if self.JWT_SECRET_KEY == _DEV_ONLY_JWT_SECRET:
                raise ValueError(
                    "JWT_SECRET_KEY e' ancora il placeholder di sviluppo: valorizzalo con un "
                    "secret robusto (es. python -c \"import secrets; print(secrets.token_urlsafe(64))\") "
                    "prima di avviare in ENVIRONMENT=production."
                )
            if len(self.JWT_SECRET_KEY) < 32:
                raise ValueError(
                    "JWT_SECRET_KEY troppo corto per un ambiente di produzione (minimo 32 caratteri)."
                )
        return self

    @property
    def sqlalchemy_database_url(self) -> str:
        if self.DATABASE_URL:
            return self.DATABASE_URL
        return (
            f"mysql+pymysql://{self.DB_USER}:{self.DB_PASSWORD}"
            f"@{self.DB_HOST}:{self.DB_PORT}/{self.DB_NAME}?charset=utf8mb4"
        )

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
