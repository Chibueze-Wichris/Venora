/**
 * Pure date utilities. Everything is UTC-safe: dates are parsed into
 * `yyyy-mm-dd` strings and compared as day counts, never via local-time
 * Date arithmetic, so behaviour is identical in the sandbox, on Vercel, and
 * in tests regardless of timezone.
 */

const MONTHS: Record<string, number> = {
  january: 1, jan: 1,
  february: 2, feb: 2,
  march: 3, mar: 3,
  april: 4, apr: 4,
  may: 5,
  june: 6, jun: 6,
  july: 7, jul: 7,
  august: 8, aug: 8,
  september: 9, sep: 9, sept: 9,
  october: 10, oct: 10,
  november: 11, nov: 11,
  december: 12, dec: 12,
};

function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

function daysInMonth(y: number, m: number): number {
  const table = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (m === 2 && isLeapYear(y)) return 29;
  return table[m - 1];
}

/** Validate + normalise a y/m/d triple into an ISO date string, or null. */
export function isoFromParts(
  year: number,
  month: number,
  day: number,
): string | null {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth(year, month) ||
    year < 1900 ||
    year > 2100
  ) {
    return null;
  }
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${String(year).padStart(4, '0')}-${mm}-${dd}`;
}

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const US_RE = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/;
const MONTH_FIRST_RE = /^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/;
const DAY_FIRST_RE = /^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})$/;

/**
 * Parse the date formats that show up in W-9s, COIs, and invoices:
 * `2026-12-31`, `12/31/2026`, `12/31/26`, `December 31, 2026`,
 * `Dec 31 2026`, `31 December 2026`. Returns `yyyy-mm-dd` or null.
 */
export function parseDate(input: string | null | undefined): string | null {
  if (!input) return null;
  const text = String(input).trim();

  let m = text.match(ISO_RE);
  if (m) return isoFromParts(+m[1], +m[2], +m[3]);

  m = text.match(US_RE);
  if (m) {
    const year = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    return isoFromParts(year, +m[1], +m[2]);
  }

  m = text.match(MONTH_FIRST_RE);
  if (m) {
    const month = MONTHS[m[1].toLowerCase()];
    if (month) return isoFromParts(+m[3], month, +m[2]);
  }

  m = text.match(DAY_FIRST_RE);
  if (m) {
    const month = MONTHS[m[2].toLowerCase()];
    if (month) return isoFromParts(+m[3], month, +m[1]);
  }

  return null;
}

/** Scan free text (a label's value, a line) for the first parseable date. */
export function parseDateInText(input: string | null | undefined): string | null {
  if (!input) return null;
  const direct = parseDate(input);
  if (direct) return direct;
  const candidates = String(input).match(
    /\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4}|[A-Za-z]{3,9}\.?\s+\d{1,2},?\s+\d{4}|\d{1,2}\s+[A-Za-z]{3,9}\.?,?\s+\d{4}/g,
  );
  for (const candidate of candidates ?? []) {
    const parsed = parseDate(candidate);
    if (parsed) return parsed;
  }
  return null;
}

/** Whole-day difference (`to - from`). Negative when `to` precedes `from`. */
export function daysBetween(fromISO: string, toISO: string): number {
  const a = Date.parse(`${fromISO}T00:00:00Z`);
  const b = Date.parse(`${toISO}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return NaN;
  return Math.round((b - a) / 86_400_000);
}

/** Today (UTC) as `yyyy-mm-dd`. */
export function todayISO(date: Date = new Date()): string {
  return isoFromParts(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
  )!;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** Human display form: `2026-12-31` → `December 31, 2026`. Null passes through. */
export function formatDateLong(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const m = iso.match(ISO_RE);
  if (!m) return iso;
  return `${MONTH_NAMES[+m[2] - 1]} ${+m[3]}, ${m[1]}`;
}

/** Compact display form: `2026-12-31` → `Dec 31, 2026`. Null passes through. */
export function formatDateShort(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const m = iso.match(ISO_RE);
  if (!m) return iso;
  return `${MONTH_NAMES[+m[2] - 1].slice(0, 3)} ${+m[3]}, ${m[1]}`;
}