"""Pure domain package.

No I/O, no environment, no framework, no database driver. Everything here is a
function of its arguments, so the interesting product rules — how a brief is
read, how venues are ranked, how a total is calculated, which status
transitions are legal — are testable without a server.
"""

from __future__ import annotations
