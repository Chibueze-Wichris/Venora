"""Configuration read from the environment. Everything optional has a safe local default."""

from __future__ import annotations

import os
import re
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
    db_pool_size: int
    db_command_timeout: float
    is_serverless: bool
    # Which env var supplied the URL, and the host it resolved to. Both are
    # reported by /health: a deployment pointing at the local-dev fallback is
    # otherwise indistinguishable from one with a wrong password in it.
    database_url_source: str = "fallback"
    database_host: str | None = None
    # The *shape* of what arrived, for reporting only: the user part as written,
    # how long the password is, and whether it arrived percent-encoded. None of
    # these is the secret, and all three decide whether a paste that looks
    # correct will authenticate.
    database_user: str | None = None
    database_password_length: int | None = None
    database_password_encoded: bool = False

    @property
    def is_dev_auth(self) -> bool:
        return self.auth_mode == DEV


def load_settings() -> Settings:
    # The Supabase pooler URL wins in production; DATABASE_URL covers local dev.
    # "postgresql://..." (libpq's own name) is accepted too: the variable is
    # set by hand in a dashboard, and pasting the wrong one of the two names is
    # the easiest mistake to make there.
    database_url = ""
    database_url_source = "fallback"
    for candidate in ("SUPABASE_DB_URL", "SUPABASE_DATABASE_URL", "DATABASE_URL"):
        value = os.getenv(candidate)
        if value and value.strip():
            database_url = value
            database_url_source = candidate
            break
    if not database_url:
        database_url = "postgresql://venora:venora@127.0.0.1:5432/venora"
    # asyncpg wants postgresql:// not postgres://, and no libpq-only params.
    database_url = database_url.replace("postgres://", "postgresql://", 1)
    # Supabase's dashboard hands out the pooler URL with `?sslmode=require`.
    # The driver takes TLS as a connection argument, so the query parameter has
    # to come off; db.py sets the ssl argument when the host needs it.
    database_url = re.sub(r"([?&])sslmode=[^&]*&?", r"\1", database_url)
    database_url = database_url.replace("?&", "?").rstrip("?&")
    return Settings(
        database_url=database_url,
        auth_mode=(os.getenv("VENORA_AUTH_MODE") or DEV).strip().lower(),
        supabase_url=(os.getenv("SUPABASE_URL") or "").rstrip("/") or None,
        supabase_jwt_secret=(os.getenv("SUPABASE_JWT_SECRET") or "").strip() or None,
        admin_emails=_split(os.getenv("VENORA_ADMIN_EMAILS")),
        cors_origins=tuple(
            part.strip()
            for part in (os.getenv("VENORA_CORS_ORIGINS") or "").split(",")
            if part.strip()
        ),
        # Serverless gets a smaller pool: each instance is its own client, and
        # Supabase's pooler has a fixed connection budget to share between them.
        db_pool_size=int(os.getenv("VENORA_DB_POOL_SIZE") or ("2" if _serverless() else "5")),
        db_command_timeout=float(os.getenv("VENORA_DB_COMMAND_TIMEOUT") or "15"),
        is_serverless=_serverless(),
        database_url_source=database_url_source,
        database_host=_host_of(database_url),
        database_user=_user_of(database_url),
        database_password_length=_password_length(database_url),
        database_password_encoded=_password_is_encoded(database_url),
    )


def _host_of(database_url: str) -> str | None:
    """Host from a DSN, for reporting only. Never logs the password."""
    from urllib.parse import urlparse

    try:
        return urlparse(database_url).hostname
    except ValueError:
        return None


def _user_of(database_url: str) -> str | None:
    """User part exactly as written, for reporting only.

    On the shared pooler this must read ``postgres.<project-ref>``. It is not a
    secret: the form ``postgres`` vs ``postgres.<ref>`` is the difference
    between a routable and a non-routable connection.
    """
    from urllib.parse import urlparse

    try:
        return urlparse(database_url).username
    except ValueError:
        return None


def _password_of(database_url: str) -> str | None:
    """The raw password as it appears in the URL, or None.

    Split by hand rather than with urlparse: urlparse silently drops an
    unencoded ``#`` (it begins a fragment) and percent-decodes the rest, so it
    cannot tell "the password contains an @ or #" from "the password is wrong".
    """
    scheme, _, remainder = database_url.partition("://")
    if not remainder:
        return None
    authority = remainder.split("/", 1)[0]
    if "@" not in authority:
        return None
    userinfo = authority.rsplit("@", 1)[0]
    if ":" not in userinfo:
        return None
    return userinfo.split(":", 1)[1].split("?", 1)[0]


def _password_length(database_url: str) -> int | None:
    password = _password_of(database_url)
    return None if password is None else len(password)


def _password_is_encoded(database_url: str) -> bool:
    password = _password_of(database_url)
    return bool(password and "%" in password)


def _serverless() -> bool:
    """True inside a function runtime that freezes between requests."""
    return bool(os.getenv("VERCEL") or os.getenv("AWS_LAMBDA_FUNCTION_NAME"))
