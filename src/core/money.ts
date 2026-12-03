/**
 * Pure money utilities. Integer pence everywhere in Venora (AGENTS.md §7):
 * parsing turns `"£1,234.56"` into `123456`, formatting turns it back.
 * Floats never enter the domain. The launch market is Manchester, so the
 * display currency is GBP; the parser also accepts `$` for pasted input.
 */

const MONEY_RE = /^[$£]?\s?(-?\d{1,3}(?:,\d{3})*|\d+)(?:\.(\d{1,2}))?$/;

/**
 * Parse a money string into integer cents. Accepts `$1,234.56`, `1234.56`,
 * `1,234`, `$99`. Returns null when the input is missing or malformed
 * (e.g. `1.234`, `$`, empty).
 */
export function parseMoneyToCents(
  input: string | number | null | undefined,
): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === 'number') {
    return Number.isFinite(input) ? Math.round(input * 100) : null;
  }
  const text = input.trim();
  if (!text) return null;
  const m = text.match(MONEY_RE);
  if (!m) return null;
  const whole = m[1].replace(/,/g, '');
  const fracRaw = m[2] ?? '';
  const frac = fracRaw.padEnd(2, '0').slice(0, 2);
  const sign = whole.startsWith('-') ? -1 : 1;
  const abs = whole.replace(/^-/, '');
  return sign * (Number(abs) * 100 + Number(frac));
}

/**
 * Find the first money amount in free text. Returns cents, or null.
 * Scans for `$N` or bare `N` with 2-decimal tails — invoice "Amount due"
 * lines and COI limit lines both funnel through here.
 */
export function parseFirstMoney(
  input: string | null | undefined,
): number | null {
  if (!input) return null;
  const matches = String(input).match(
    /[$£]\s?\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?\b|[$£]\s?\d+(?:\.\d{1,2})?\b|\b\d{1,3}(?:,\d{3})*(?:\.\d{2})\b/g,
  );
  for (const candidate of matches ?? []) {
    const cents = parseMoneyToCents(candidate);
    if (cents !== null) return cents;
  }
  return null;
}

/** Format pence as `£1,234.56` (negative: `-£1,234.56`). */
export function formatCents(cents: number | null | undefined): string {
  if (cents === null || cents === undefined || !Number.isFinite(cents)) {
    return '—';
  }
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(Math.round(cents));
  const pounds = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const frac = String(abs % 100).padStart(2, '0');
  return `${sign}£${pounds}.${frac}`;
}