/**
 * Dates. The API stores ISO strings and the server decides what is expired;
 * this module formats for humans and does arithmetic only where a countdown is
 * the feature itself.
 */

const longFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/London",
});

const shortFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "Europe/London",
});

const dayMonthFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Europe/London",
});

const timeFormatter = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/London",
});

function toDate(value: string | Date): Date {
  return value instanceof Date ? value : new Date(`${value}T12:00:00`);
}

/** Thu 14 Jan 2027 — the one long format used in copy and confirmations. */
export function longDate(value: string | Date | null | undefined): string {
  if (!value) return "Date to confirm";
  return longFormatter.format(toDate(value));
}

export function shortDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  return shortFormatter.format(toDate(value));
}

/** Thursday 14 January — for the booking review panel. */
export function dayMonth(value: string | Date | null | undefined): string {
  if (!value) return "Date to confirm";
  return dayMonthFormatter.format(toDate(value));
}

export function clockTime(value: string | null | undefined): string {
  if (!value) return "—";
  const [hours, minutes] = value.split(":");
  const date = new Date();
  date.setHours(Number(hours ?? 0), Number(minutes ?? 0), 0, 0);
  return timeFormatter.format(date);
}

export function timeRange(
  start: string | null | undefined,
  end: string | null | undefined,
): string {
  if (!start || !end) return "Time to confirm";
  return `${clockTime(start)}–${clockTime(end)}`;
}

/**
 * "In 37 days". Cautious on purpose: without a full parse of "today" in the
 * viewer's zone, an off-by-one here would be visible in the UI, so only whole
 * day counts at midday are used.
 */
export function countdown(value: string | null | undefined, from = new Date()): string {
  if (!value) return "Date to confirm";
  const target = toDate(value);
  const base = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12);
  const days = Math.round((target.getTime() - base.getTime()) / 86_400_000);
  if (days < 0) return "Date passed";
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days < 14) return `In ${days} days`;
  if (days < 60) return `In ${Math.round(days / 7)} weeks`;
  return `In ${Math.round(days / 30)} months`;
}

export function relativeTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const then = new Date(iso);
  const minutes = Math.round((Date.now() - then.getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days}d ago`;
}

/** "14 Jan 2027" input value for a date field. */
export function toInputDate(value: string | Date | null | undefined): string {
  if (!value) return "";
  const date = toDate(value);
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * `YYYY-MM-DD` for a date input.
 *
 * Built from local parts rather than `toISOString`, which converts to UTC and
 * can shift a date by a day for anyone east or west of Greenwich.
 */
export function dateInput(value: string | Date | null | undefined): string {
  if (!value) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

/** How long a venue has left to reply, phrased for a console badge. */
export function deadline(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return "No deadline";
  const target = new Date(iso);
  if (Number.isNaN(target.getTime())) return "No deadline";
  const hours = (target.getTime() - now.getTime()) / 3_600_000;
  if (hours < 0) return `${Math.ceil(Math.abs(hours))}h late`;
  if (hours < 1) return "Due now";
  return `${Math.floor(hours)}h left`;
}
