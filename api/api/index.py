"""Vercel entrypoint for the Venora API.

Vercel's file-based Python functions serve a module at its *file path*
(``api/index.py`` at ``/api``) and forward the original URL path unchanged.
This codebase defines routes without an ``/api`` prefix, so the application is
built twice from the same routers:

* bare paths — ``/venues`` — for local uvicorn, the tests, and any ingress that
  does not add a prefix;
* under ``/api`` — ``/api/venues`` — which is the shape Vercel forwards.

Both copies share the router objects, so there is one implementation of every
route, one set of dependencies and one set of error handlers. Duplicating the
*mounting* is cheap; duplicating the routes would not be.

``lib/api/schema.d.ts`` stays generated from the bare copy, so the browser's
``/api/venues`` call is checked against the same operation that serves it.

Local development is untouched: ``uvicorn app.main:app`` imports the package
directly, without Vercel's builder involved.
"""

from __future__ import annotations

import sys
import traceback
from pathlib import Path


# The function root is ``api/`` (Vercel detects FastAPI from
# ``api/pyproject.toml``), so ``app`` is importable from here. Some layouts put
# the repository root on the path instead; accept either rather than depend on
# which one the builder picked.
_HERE = Path(__file__).resolve().parents[1]
for _candidate in (_HERE, _HERE.parent):
    if (_candidate / "app" / "main.py").exists() and str(_candidate) not in sys.path:
        sys.path.insert(0, str(_candidate))

try:
    from app.main import build_app
except Exception as _exc:  # pragma: no cover - only reachable on a broken build
    # A silent 500 with an empty body is the worst possible failure here: it
    # gives no clue whether the cause was an import, a dependency, or config.
    traceback.print_exc()
    raise RuntimeError(
        "Venora API failed to import. The traceback above names the missing module "
        "or bad configuration; fix it and redeploy rather than serving 500s."
    ) from _exc

# Vercel forwards the public path, so /api/venues must actually exist here.
app = build_app(prefix="/api")
