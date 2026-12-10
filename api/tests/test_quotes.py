from __future__ import annotations

import pytest

from app.domain.money import (
    add_vat,
    format_money,
    format_pounds,
    parse_money,
    vat_component,
)
from app.domain.quotes import (
    QuoteError,
    QuoteLine,
    calculate_totals,
    comparison_labels,
    deposit_pence,
)


# The three sample quotes from the design brief.
WATERSIDE = [
    QuoteLine("space_hire", "Waterside Main Hall", 1, 120_000),
    QuoteLine("catering", "Delegate lunch", 60, 2_500),
    QuoteLine("av", "AV & 2 breakouts", 1, 40_000),
]
GRANBY = [
    QuoteLine("space_hire", "Granby Function Room", 1, 90_000),
    QuoteLine("catering", "Delegate lunch", 60, 3_000),
    QuoteLine("av", "AV & 2 breakouts", 1, 35_000),
]
CQ = [
    QuoteLine("space_hire", "Studio hire", 1, 80_000),
    QuoteLine("catering", "Catering", 60, 2_500),
    QuoteLine("av", "AV", 1, 25_000),
    QuoteLine("parking", "18 parking bays", 1, 23_000),
]


def test_totals_match_the_design_brief_sample_quotes() -> None:
    assert calculate_totals(WATERSIDE, vat_inclusive=True).total_pence == 310_000
    assert calculate_totals(GRANBY, vat_inclusive=True).total_pence == 305_000
    assert calculate_totals(CQ, vat_inclusive=True).total_pence == 278_000


def test_line_total_is_quantity_times_unit_price() -> None:
    totals = calculate_totals(WATERSIDE, vat_inclusive=True)
    assert totals.subtotal_pence == 120_000 + 150_000 + 40_000


def test_vat_is_contained_not_added_when_prices_are_inclusive() -> None:
    totals = calculate_totals(WATERSIDE, vat_inclusive=True)
    assert totals.total_pence == 310_000
    assert totals.vat_pence == 51_667  # 20/120 of £3,100
    assert totals.net_pence + totals.vat_pence == totals.total_pence


def test_vat_is_added_when_prices_are_exclusive() -> None:
    totals = calculate_totals(WATERSIDE, vat_inclusive=False)
    assert totals.net_pence == 310_000
    assert totals.total_pence == 372_000


def test_deposit_rounds_down_so_we_never_over_collect() -> None:
    assert deposit_pence(310_000, 25) == 77_500
    assert deposit_pence(305_000, 25) == 76_250
    assert deposit_pence(101, 25) == 25


def test_a_quote_with_no_lines_cannot_be_sent() -> None:
    with pytest.raises(QuoteError) as raised:
        calculate_totals([], vat_inclusive=True)
    assert raised.value.code == "quote_empty"


def test_negative_quantities_are_refused() -> None:
    with pytest.raises(QuoteError) as raised:
        calculate_totals([QuoteLine("catering", "Lunch", -1, 2_500)], vat_inclusive=True)
    assert raised.value.code == "quote_negative"


def test_unknown_category_is_refused() -> None:
    with pytest.raises(QuoteError) as raised:
        calculate_totals([QuoteLine("mystery", "Something", 1, 100)], vat_inclusive=True)
    assert raised.value.code == "quote_bad_category"


def test_discounts_reduce_the_total() -> None:
    lines = [*WATERSIDE, QuoteLine("discount", "Launch offer", 1, -10_000)]
    totals = calculate_totals(lines, vat_inclusive=True)
    assert totals.discount_pence == 10_000
    assert totals.total_pence == 300_000


def test_only_the_single_lowest_total_is_tagged() -> None:
    labels = comparison_labels({"w": 310_000, "g": 305_000, "cq": 278_000})
    assert labels == {"cq": "Lowest total"}


def test_no_tag_when_totals_tie_or_there_is_one_quote() -> None:
    assert comparison_labels({"a": 100, "b": 100}) == {}
    assert comparison_labels({"a": 100}) == {}
    assert comparison_labels({}) == {}


def test_money_round_trips_without_precision_loss() -> None:
    assert parse_money("£3,000") == 300_000
    assert parse_money("£3,000.50") == 300_050
    assert format_money(300_000) == "£3,000.00"
    assert format_pounds(65_000) == "£650"
    assert format_pounds(65_050) == "£650.50"
    assert vat_component(0) == 0
    assert add_vat(100_000) == 120_000


def test_formatting_uses_tabular_safe_thousands_separators() -> None:
    assert format_money(1_234_567) == "£12,345.67"
    assert format_money(-500) == "-£5.00"
