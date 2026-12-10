"""Local development database.

Starts a bundled PostgreSQL (via ``pgserver``), applies the SQL migrations from
``supabase/migrations`` in order, and prints the connection URL. Idempotent: the
data directory persists between runs, and the migrations are safe to re-apply.

    python scripts/dev_db.py            # start and seed, print URL
    python scripts/dev_db.py --reset    # destroy the data directory first

No Docker, no system Postgres, no cloud round-trip: the same SQL that runs on
Supabase runs here.
"""

from __future__ import annotations

import argparse
import asyncio
import shutil
import sys
from pathlib import Path

import asyncpg
import pgserver


ROOT = Path(__file__).resolve().parents[2]
MIGRATIONS = ROOT / "supabase" / "migrations"
DATA_DIR = ROOT / ".pgdata"


async def apply(url: str) -> None:
    connection = await asyncpg.connect(url)
    try:
        for path in sorted(MIGRATIONS.glob("*.sql")):
            print(f"  applying {path.name}", flush=True)
            await connection.execute(path.read_text())
    finally:
        await connection.close()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--reset", action="store_true")
    args = parser.parse_args()

    if args.reset and DATA_DIR.exists():
        shutil.rmtree(DATA_DIR)
    DATA_DIR.mkdir(exist_ok=True)

    server = pgserver.get_server(str(DATA_DIR))
    url = server.get_uri()
    print(f"database ready: {url}")
    asyncio.run(apply(url))
    print("\nDATABASE_URL=" + url)
    print("Keep this process alive with `python scripts/dev_db.py --serve`; for a shell, export the URL above.")
    if "--serve" in sys.argv:
        server.cleanup_mode = "stop"
        try:
            while True:
                asyncio.run(asyncio.sleep(3600))
        except KeyboardInterrupt:
            pass
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
