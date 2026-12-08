"""Configuration read from the environment. Everything optional has a safe local default."""

from __future__ import annotations

import os
from dataclasses import dataclass


DEV = "dev"


def _split(value: str | None) -> tuple[str, ...]:
    if not value:
        return ()
    return tuple(part.strip().lower() for part in value.split(",") if part.strip())


@dataclass(frozen=True)
class Settings:
    database_url: str
    auth_mode: str
    supabase_url: str | None
    supabase_jwt_secret: str | None
    admin_emails: tuple[str, ...]
    cors_origins: tuple[str, ...]

    @property
    def is_dev_auth(self) -> bool:
        return self.auth_mode == DEV


def load_settings() -> Settings:
    # The Supabase pooler URL wins in production; DATABASE_URL covers local dev.
    database_url = (
        os.getenv("SUPABASE_DB_URL")
        or os.getenv("DATABASE_URL")
        or "postgresql://venora:venora@127.0.0.1:5432/venora"
    )
    # asyncpg wants postgresql:// not postgres://, and no libpq-only params.
    database_url = database_url.replace("postgres://", "postgresql://", 1)
    return Settings(
        database_url=database_url,
        auth_mode=(os.getenv("VENORA_AUTH_MODE") or DEV).strip().lower(),
        supabase_url=(os.getenv("SUPABASE_URL") or "").rstrip("/") or None,
        supabase_jwt_secret=os.getenv("SUPABASE_JWT_SECRET") or None,
        admin_emails=_split(os.getenv("VENORA_ADMIN_EMAILS")),
        cors_origins=tuple(
            part.strip()
            for part in (os.getenv("VENORA_CORS_ORIGINS") or "").split(",")
            if part.strip()
        ),
    )
