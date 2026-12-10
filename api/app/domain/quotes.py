"""Deterministic quote arithmetic.

Every buyer-facing total is computed here from the venue's structured line
items. Two consequences the whole product depends on:

- The number the buyer compares is never typed by the venue and never written
  by a model. It is the sum of what the venue entered, printed in mono and
  labelled "Calculated by Venora".
- A quote cannot be sent with a total that disagrees with its lines, because
  there is no stored total to disagree with.
"""

from __future__ import annotations

from dataclasses import dataclass

from .money import add_vat, vat_component


LINE_CATEGORIES = ("space_hire", "catering", "av", "equipment", "parking", "service", "discount")


class QuoteError(ValueError):
    """A quote that would be dishonest if it reached a buyer."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code


@dataclass(frozen=True)
class QuoteLine:
    category: str
    description: str
    quantity: int
    unit_price_pence: int

    @property
    def total_pence(self) -> int:
        return self.quantity * self.unit_price_pence


@dataclass(frozen=True)
class QuoteTotals:
    subtotal_pence: int
    discount_pence: int
    total_pence: int
    net_pence: int
    vat_pence: int

    def to_dict(self) -> dict:
        """Snake_case, to match the wire models.

        A camelCase version here was silently coerced by Pydantic into zeros in
        some paths and raised KeyError in others. Wire naming is decided in one
        place — the schemas — and every dict that feeds them speaks it.
        """
        return {
            "subtotal_pence": self.subtotal_pence,
            "discount_pence": self.discount_pence,
            "total_pence": self.total_pence,
            "net_pence": self.net_pence,
            "vat_pence": self.vat_pence,
        }


def validate_lines(lines: list[QuoteLine]) -> None:
    if not lines:
        raise QuoteError("quote_empty", "A quote needs at least one line before it can be sent.")
    for line in lines:
        if line.category not in LINE_CATEGORIES:
            raise QuoteError("quote_bad_category", f"Unknown line category '{line.category}'.")
        # A discount is the one category where a negative unit price is the point.
        if line.quantity < 0 or (line.unit_price_pence < 0 and line.category != "discount"):
            raise QuoteError("quote_negative", "Quantities and prices must not be negative.")
        if line.category == "discount" and line.unit_price_pence > 0:
            raise QuoteError("quote_discount_sign", "A discount line must carry a negative amount.")
        if not line.description.strip():
            raise QuoteError("quote_line_description", "Every line needs a description.")


def calculate_totals(lines: list[QuoteLine], *, vat_inclusive: bool) -> QuoteTotals:
    validate_lines(lines)
    subtotal = sum(line.total_pence for line in lines if line.category != "discount")
    discount = sum(abs(line.total_pence) for line in lines if line.category == "discount")
    net_of_discount = max(0, subtotal - discount)
    if vat_inclusive:
        total = net_of_discount
        vat = vat_component(total)
        net = total - vat
    else:
        total = add_vat(net_of_discount)
        vat = total - net_of_discount
        net = net_of_discount
    return QuoteTotals(
        subtotal_pence=subtotal,
        discount_pence=discount,
        total_pence=total,
        net_pence=net,
        vat_pence=vat,
    )


def deposit_pence(total_pence: int, percent: int) -> int:
    """Deposit rounded down to the penny: never over-collect a deposit."""
    return (total_pence * percent) // 100


def comparison_labels(totals_by_venue: dict[str, int]) -> dict[str, str]:
    """Champagne tags for the comparison screen.

    Only two labels exist, both factual: the lowest total, and the best-fit
    venue when it is not also the cheapest. Nothing is ever "recommended".
    """
    if not totals_by_venue:
        return {}
    lowest = min(totals_by_venue.values())
    labels: dict[str, str] = {}
    winners = [venue for venue, total in totals_by_venue.items() if total == lowest]
    if len(totals_by_venue) > 1 and len(winners) == 1:
        labels[winners[0]] = "Lowest total"
    return labels
