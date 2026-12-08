"""Money is integer pence, everywhere, always.

`*Cents` naming does not apply: Venora is GBP. Every amount crossing this
module's interface is an int number of pence. Formatting is the only place a
decimal string exists, so rounding can never drift between screens.
"""

from __future__ import annotations


GBP = "£"
VAT_RATE = 20  # UK standard rate, percent.

_AMOUNT_RE = None


def parse_money(text: str) -> int | None:
    """Parse the first *currency* amount in text into pence.

    Anchored to a currency symbol (or an explicit ``budget``/``spend`` label)
    on purpose: running a bare number regex over a sentence turns
    "for 60 employees … £3,000 budget" into £60. A wrong budget is worse than
    no budget, so anything without a currency marker returns None.
    """
    import re

    global _AMOUNT_RE
    if _AMOUNT_RE is None:
        _AMOUNT_RE = re.compile(
            r"(?:£|\bgbp\s*|\b(?:budget|budgeted|spend|spending|cost)\b[^£\d]{0,12})"
            r"\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?",
            re.IGNORECASE,
        )
    match = _AMOUNT_RE.search(text or "")
    if not match:
        return None
    whole = match.group(1).replace(",", "")
    frac = (match.group(2) or "").ljust(2, "0")[:2]
    return int(whole) * 100 + int(frac)


def format_money(pence: int, *, decimals: bool = True) -> str:
    """Format pence as GBP. `decimals=False` is for indicative 'from £650/day' copy."""
    sign = "-" if pence < 0 else ""
    pence = abs(int(pence))
    pounds, pennies = divmod(pence, 100)
    body = f"{pounds:,}"
    if decimals:
        return f"{sign}{GBP}{body}.{pennies:02d}"
    if pennies:
        return f"{sign}{GBP}{body}.{pennies:02d}"
    return f"{sign}{GBP}{body}"


def format_pounds(pence: int) -> str:
    """Display for indicative prices ('from £650/day'). Keeps pennies when real."""
    if pence % 100:
        return format_money(pence)
    return format_money(pence, decimals=False)


def vat_component(gross_pence: int, rate_percent: int = VAT_RATE) -> int:
    """VAT contained inside a VAT-inclusive gross amount, to the penny."""
    if gross_pence <= 0:
        return 0
    denominator = 100 + rate_percent
    return round(gross_pence * rate_percent / denominator)


def add_vat(net_pence: int, rate_percent: int = VAT_RATE) -> int:
    return net_pence + round(net_pence * rate_percent / 100)
