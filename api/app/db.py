"""Database access. One pool per event loop, explicit SQL.

An ``asyncpg`` pool is bound to the loop that created it. Tests create a fresh
loop per test, and a serverless runtime can do the same between invocations, so
a single module-level pool is a latent "another operation is in progress"
failure. The pool is therefore keyed by the running loop and rebuilt when the
loop changes; in a normal long-lived server this is exactly one pool.

The ``venora`` schema is pinned in the connection's search_path so every query
in the codebase can read as plain SQL while the retired ``public`` tables stay
untouched and unreachable by accident.

Serverless (Vercel): a function instance is frozen between invocations and
closed abruptly, so a long-lived pool is a liability. Two settings matter:
``statement_cache_size=0``, because Supabase's transaction pooler (PgBouncer)
cannot carry prepared statements between checkouts, and a small ``max_size``,
because N instances times 5 connections exhausts the pooler quickly. Either
would surface as intermittent "prepared statement already exists" or "too many
connections" errors rather than a clean failure.
"""

from __future__ import annotations

import asyncio
import contextlib
from collections.abc import AsyncIterator
from typing import Any
from urllib.parse import urlparse

import asyncpg

from .config import load_settings


_pool: asyncpg.Pool | None = None
_pool_loop: asyncio.AbstractEventLoop | None = None
_lock: asyncio.Lock | None = None
_lock_loop: asyncio.AbstractEventLoop | None = None


async def _init_connection(connection: asyncpg.Connection) -> None:
    await connection.execute("set search_path to venora, public")


def _loop() -> asyncio.AbstractEventLoop:
    return asyncio.get_event_loop_policy().get_event_loop()


def _lock_for(loop: asyncio.AbstractEventLoop) -> asyncio.Lock:
    global _lock, _lock_loop
    if _lock is None or _lock_loop is not loop:
        _lock = asyncio.Lock()
        _lock_loop = loop
    return _lock


async def get_pool() -> asyncpg.Pool:
    global _pool, _pool_loop
    loop = asyncio.get_running_loop()
    if _pool is not None and _pool_loop is not loop:
        # A previous loop's pool cannot be used here; drop the reference.
        _pool = None
    if _pool is None:
        async with _lock_for(loop):
            if _pool is None:
                settings = load_settings()
                # Both the direct host (db.<ref>.supabase.co) and the pooler
                # (*.pooler.supabase.com) require TLS. Detecting it from the
                # host, not from a leftover query parameter, means a URL pasted
                # straight from the dashboard connects rather than failing the
                # handshake.
                host = urlparse(settings.database_url).hostname or ""
                ssl: Any = "require" if host.endswith((".supabase.co", ".supabase.com")) else None
                _pool = await asyncpg.create_pool(
                    settings.database_url,
                    min_size=1,
                    max_size=settings.db_pool_size,
                    init=_init_connection,
                    ssl=ssl,
                    # PgBouncer in transaction mode cannot keep server-side
                    # prepared statements across checkouts.
                    statement_cache_size=0,
                    # Fail fast rather than hanging a request until the
                    # function's own timeout kills it.
                    command_timeout=settings.db_command_timeout,
                )
                _pool_loop = loop
    return _pool


async def close_pool() -> None:
    global _pool, _pool_loop
    if _pool is not None:
        with contextlib.suppress(Exception):
            await _pool.close()
        _pool = None
        _pool_loop = None


@contextlib.asynccontextmanager
async def connection() -> AsyncIterator[asyncpg.Connection]:
    pool = await get_pool()
    async with pool.acquire() as conn:
        yield conn


@contextlib.asynccontextmanager
async def transaction() -> AsyncIterator[asyncpg.Connection]:
    async with connection() as conn, conn.transaction():
        yield conn


async def fetch(query: str, *args: Any) -> list[asyncpg.Record]:
    async with connection() as conn:
        return await conn.fetch(query, *args)


async def fetchrow(query: str, *args: Any) -> asyncpg.Record | None:
    async with connection() as conn:
        return await conn.fetchrow(query, *args)


async def fetchval(query: str, *args: Any) -> Any:
    async with connection() as conn:
        return await conn.fetchval(query, *args)


async def execute(query: str, *args: Any) -> str:
    async with connection() as conn:
        return await conn.execute(query, *args)
