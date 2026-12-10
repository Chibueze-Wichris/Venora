"""Authentication: Supabase JWTs verified here, never trusted from the browser.

Two modes, chosen by environment only:

``VENORA_AUTH_MODE=jwt`` (production)
    The Next.js app holds the Supabase session and forwards the access token as
    ``Authorization: Bearer …``. This module verifies it against Supabase's
    JWKS (ES256) or, when a legacy project still signs HS256, against
    ``SUPABASE_JWT_SECRET``. A token that fails verification is a 401 — there
    is no fallback path.

``VENORA_AUTH_MODE=dev`` (local only)
    Identity comes from ``X-Dev-User`` / ``X-Dev-Role`` headers so the demo can
    run without email delivery. It is explicit, it is logged at startup, and it
    is impossible to select in production because ``main.py`` refuses to start
    if ``VERCEL`` is set and the mode is dev.
"""

from __future__ import annotations

import time
from dataclasses import dataclass
from functools import lru_cache

import httpx
import jwt
from fastapi import HTTPException, Request, status

from .config import Settings, load_settings


COOKIE_NAME = "venora_session"
DEFAULT_DEV_EMAIL = "claire.bennett@midlandsadvisory.co.uk"


@dataclass(frozen=True)
class Principal:
    email: str
    full_name: str
    role_hint: str  # buyer | venue_manager | admin, before venue membership is read
    subject: str | None

    @property
    def is_admin(self) -> bool:
        return self.role_hint == "admin"


@lru_cache(maxsize=1)
def settings() -> Settings:
    return load_settings()


_JWKS_TTL_SECONDS = 3600
_jwks_cache: dict[str, object] = {"at": 0.0, "keys": None}


async def _jwks() -> dict:
    cfg = settings()
    if not cfg.supabase_url:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="SUPABASE_URL is not configured, so tokens cannot be verified.",
        )
    now = time.time()
    if _jwks_cache["keys"] and now - float(_jwks_cache["at"]) < _JWKS_TTL_SECONDS:
        return {"keys": _jwks_cache["keys"]}
    url = f"{cfg.supabase_url}/auth/v1/.well-known/jwks.json"
    async with httpx.AsyncClient(timeout=5) as client:
        response = await client.get(url)
        response.raise_for_status()
        keys = response.json().get("keys", [])
    _jwks_cache.update({"at": now, "keys": keys})
    return {"keys": keys}


async def _decode(token: str) -> dict:
    cfg = settings()
    try:
        header = jwt.get_unverified_header(token)
    except jwt.InvalidTokenError as exc:
        raise _unauthorised("Malformed session token.") from exc

    algorithm = header.get("alg", "")
    if algorithm == "HS256":
        if not cfg.supabase_jwt_secret:
            # This is the server's fault, not the caller's. A 401 here would make
            # the browser throw away a perfectly good session and sign the user
            # out; a 503 keeps it and says what is actually wrong. It is also the
            # one failure that looks like "nobody is signed in" if it is not loud.
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail={
                    "code": "auth_not_configured",
                    "message": (
                        "This deployment cannot verify sessions yet: the project signs "
                        "tokens with a shared secret and SUPABASE_JWT_SECRET is not set. "
                        "Set it in the Vercel project settings."
                    ),
                },
            )
        try:
            return jwt.decode(
                token,
                cfg.supabase_jwt_secret,
                algorithms=["HS256"],
                audience="authenticated",
            )
        except jwt.InvalidTokenError as exc:
            raise _unauthorised("Session expired or invalid.") from exc

    key_set = await _jwks()
    try:
        key = jwt.PyJWK.from_dict(
            next(k for k in key_set["keys"] if k.get("kid") == header.get("kid")),
            algorithm=algorithm or "ES256",
        )
    except (StopIteration, jwt.PyJWTError) as exc:
        raise _unauthorised("Session key not recognised.") from exc
    try:
        return jwt.decode(
            token,
            key.key,
            algorithms=[algorithm or "ES256"],
            audience="authenticated",
        )
    except jwt.InvalidTokenError as exc:
        raise _unauthorised("Session expired or invalid.") from exc


def _unauthorised(message: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail={"code": "unauthorised", "message": message},
        headers={"WWW-Authenticate": "Bearer"},
    )


async def principal_from_request(request: Request) -> Principal:
    cfg = settings()

    if cfg.is_dev_auth:
        email = (request.headers.get("x-dev-user") or DEFAULT_DEV_EMAIL).strip().lower()
        full_name = request.headers.get("x-dev-name") or _name_from_email(email)
        role = (request.headers.get("x-dev-role") or "").strip().lower()
        role = role or _role_from_email(email, cfg)
        return Principal(email=email, full_name=full_name, role_hint=role, subject=None)

    token = request.cookies.get(COOKIE_NAME)
    if not token:
        header = request.headers.get("authorization", "")
        if header.lower().startswith("bearer "):
            token = header[7:].strip()
    if not token:
        raise _unauthorised("Sign in to continue.")

    claims = await _decode(token)
    email = str(claims.get("email") or "").strip().lower()
    if not email:
        raise _unauthorised("This session has no email address.")
    metadata = claims.get("user_metadata") or {}
    full_name = str(metadata.get("full_name") or _name_from_email(email))
    return Principal(
        email=email,
        full_name=full_name,
        role_hint=_role_from_email(email, cfg),
        subject=str(claims.get("sub") or "") or None,
    )


def _name_from_email(email: str) -> str:
    local = email.split("@")[0].replace(".", " ").replace("_", " ")
    return local.title() or "Venora user"


def _role_from_email(email: str, cfg: Settings) -> str:
    """Role comes from configuration, never from guessing at an email domain.

    Venue staff are members of a venue (``venue_members``); the session endpoint
    promotes them to ``venue_manager`` from that membership. Anything derived
    from a domain name would be a security control invented by typography.
    """
    if email in cfg.admin_emails:
        return "admin"
    return "buyer"
