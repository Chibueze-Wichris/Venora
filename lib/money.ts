/**
 * Money formatting for the browser.
 *
 * The API sends integer pence and the server computes every total. This module
 * only *displays* those numbers — it never adds them up, because a second
 * implementation of arithmetic is a second answer waiting to disagree.
 */

const gbp = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const gbpPence = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** £3,100 — for headline prices, budgets and comparison totals. */
export function money(pence: number | null | undefined): string {
  if (pence === null || pence === undefined) return "—";
  return gbp.format(Math.round(pence / 100));
}

/** £3,100.00 — where a penny-level figure must be exact (VAT lines). */
export function moneyExact(pence: number | null | undefined): string {
  if (pence === null || pence === undefined) return "—";
  return gbpPence.format(pence / 100);
}

/** £650/day style labels, honest about whether the figure is a rate or a floor. */
export function rate(pence: number | null | undefined, suffix = "/day"): string {
  if (pence === null || pence === undefined) return "Price on request";
  return `${money(pence)}${suffix}`;
}

export function percent(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `${Math.round(value)}%`;
}

/**
 * Parse a user-typed amount into pence.
 *
 * Accepts "1,200", "£1,200.50", "1200.5" and rejects anything else rather than
 * guessing — a wrong venue price is worse than an empty field. Rounds to the
 * nearest penny because float maths on pounds is not exact.
 */
export function parsePounds(input: string | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  const cleaned = input.replace(/[£,\s]/g, "");
  if (cleaned === "") return null;
  if (!/^-?\d*\.?\d{0,2}$/.test(cleaned)) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value)) return null;
  return Math.round(value * 100);
}
