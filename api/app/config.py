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
    database_password_decoded: bool = False
    database_url_malformed: bool = False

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
        # Trim around the value: a dashboard copy box hands over a trailing
        # line break easily, and http.client answers it with "Name or service
        # not known", which reads as a DNS fault. Whitespace *inside* the
        # userinfo is left alone and reported instead, because a password may
        # legitimately contain a space.
        value = value.strip() if value else value
        if value:
            database_url = value
            database_url_source = candidate
            break
    if not database_url:
        database_url = "postgresql://venora:venora@127.0.0.1:5432/venora"
    # A URL that arrived fully percent-encoded ("postgresql%3A%2F%2F...") has no
    # scheme to parse: asyncpg reports `scheme is expected to be either
    # "postgresql" or "postgres", got ''`, which reads as a broken config rather
    # than as an over-encoded paste. Percent-encoding belongs to the password's
    # reserved characters only, so one whole-string decode is always the intent.
    database_url = _decode_whole_url(database_url)
    # asyncpg wants postgresql:// not postgres://, and no libpq-only params.
    database_url = database_url.replace("postgres://", "postgresql://", 1)
    # Double-encoded passwords (%2523 for a literal "23") would be sent as
    # "%2523" and rejected. Collapsing is opt-in in the naive sense: it only
    # happens when decoding produces a valid URL and changes the password, and
    # the health endpoint reports that it happened.
    database_url, password_fixed = _collapse_double_encoded_password(database_url)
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
        database_user=_user_as_sent(database_url),
        database_password_length=_password_length(database_url),
        database_password_encoded=_password_is_encoded(database_url),
        database_password_decoded=password_fixed,
        # A DSN that still has no "@" after whole-URL decoding was only
        # *partially* encoded: the "@" before the host became "%40", so the
        # driver reads the host as part of the username and compares a password
        # that was never sent. That failure looks like bad credentials, which is
        # precisely why it needs naming.
        database_url_malformed=("://" in database_url and "@" not in database_url),
    )


def _host_of(database_url: str) -> str | None:
    """Host from a DSN, for reporting only. Never logs the password."""
    from urllib.parse import urlparse

    try:
        return urlparse(database_url).hostname
    except ValueError:
        return None


def _userinfo_of(database_url: str) -> tuple[str, str] | None:
    """(username, password) exactly as they appear in the URL, or None.

    Split by hand rather than with urlparse: urlparse silently drops an
    unencoded ``#`` (it begins a fragment) and percent-decodes the rest, so it
    cannot tell "the password contains an @ or #" from "the password is wrong".
    It also truncates the password at a newline, which is exactly the paste
    damage this function exists to catch.
    """
    _, _, remainder = database_url.partition("://")
    if not remainder:
        return None
    authority = remainder.split("/", 1)[0]
    if "@" not in authority:
        return None
    userinfo = authority.rsplit("@", 1)[0]
    if ":" not in userinfo:
        return None
    user, _, password = userinfo.partition(":")
    return user, password.split("?", 1)[0]


def _decode_whole_url(database_url: str) -> str:
    """Undo a whole-URL percent-encoding, and only that.

    The tell is unambiguous: a real DSN contains ``://`` and ``@``; a
    percent-encoded copy of one contains ``%3A%2F%2F`` and ``%40`` and no
    scheme at all. Decoding only when the result is a parseable URL keeps this
    from corrupting a correct value.
    """
    from urllib.parse import unquote

    if "://" in database_url or "%3A" not in database_url.upper():
        return database_url
    decoded = unquote(database_url)
    if "://" in decoded and "@" in decoded:
        return decoded
    return database_url


def _collapse_double_encoded_password(database_url: str) -> tuple[str, bool]:
    """Send the password the user meant when they encoded it twice.

    ``%2540`` decodes to the literal text ``%40``, which the server compares as
    four characters rather than as ``@``. One further decode restores the
    intent. Only applied when the extra pass actually changes the password.
    """
    from urllib.parse import unquote

    parts = _userinfo_of(database_url)
    if parts is None:
        return database_url, False
    user, password = parts
    if "%25" not in password:
        return database_url, False
    decoded = unquote(password)
    if decoded == password:
        return database_url, False

    scheme, _, tail = database_url.partition("://")
    _, _, hostpart = tail.rpartition("@")
    return f"{scheme}://{user}:{decoded}@{hostpart}", True


def userinfo_has_encoded_at(database_url: str) -> bool:
    """True when a ``%40`` in the userinfo was almost certainly meant as ``@``.

    This is the pooler host arriving percent-encoded while the rest of the URL
    is not, which happens when only part of the string is passed through an
    encoder. The decoded ``@`` then sits inside the username, and the driver
    treats everything after the real ``@`` as the password.
    """
    parts = _userinfo_of(database_url)
    return bool(parts and "%40" in parts[0].upper())


def _password_of(database_url: str) -> str | None:
    parts = _userinfo_of(database_url)
    return None if parts is None else parts[1]


def _user_as_sent(database_url: str) -> str:
    """The user part as it will actually be transmitted.

    Percent-encoded bytes are decoded because that is what the server compares;
    showing the encoded form would make a correct ``postgres.%72ef`` look wrong.
    """
    from urllib.parse import unquote

    parts = _userinfo_of(database_url)
    return "" if parts is None else unquote(parts[0]).strip()


def has_paste_damage(database_url: str) -> bool:
    """Whitespace or a newline inside the userinfo.

    A trailing newline is refused by http.client with an exception that reads
    like a DNS failure ("Name or service not known"), which sends the search
    after the host instead of after the paste.
    """
    parts = _userinfo_of(database_url)
    if parts is None:
        return False
    return any(char.isspace() for part in parts for char in part)


def _password_length(database_url: str) -> int | None:
    password = _password_of(database_url)
    return None if password is None else len(password)


def _password_is_encoded(database_url: str) -> bool:
    password = _password_of(database_url)
    return bool(password and "%" in password)


def jwt_secret_signs_anon_key(jwt_secret: str | None, anon_key: str | None) -> bool | None:
    """Does the configured secret actually verify the browser's public key?

    The anon key is a JWT signed with the project's JWT secret, and it is
    public by design (``NEXT_PUBLIC_*``). Re-signing its header and payload with
    the configured secret therefore proves, without any credential leaving the
    process, whether this deployment can verify the tokens Supabase issues to
    the browser. A mismatch is the silent case: every sign-in succeeds at
    Supabase and is then rejected here as "session expired".

    Returns None when either value is unavailable, which is not a failure.
    """
    import base64
    import hashlib
    import hmac

    if not jwt_secret or not anon_key:
        return None
    parts = anon_key.split(".")
    if len(parts) != 3:
        return None
    signing_input = f"{parts[0]}.{parts[1]}".encode()
    expected = hmac.new(jwt_secret.encode(), signing_input, hashlib.sha256).digest()
    actual = base64.urlsafe_b64decode(parts[2] + "=" * (-len(parts[2]) % 4))
    return hmac.compare_digest(expected, actual)


def _serverless() -> bool:
    """True inside a function runtime that freezes between requests."""
    return bool(os.getenv("VERCEL") or os.getenv("AWS_LAMBDA_FUNCTION_NAME"))
