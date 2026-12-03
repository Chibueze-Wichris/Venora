/**
 * DEEP MODULE #1 — the compliance engine.
 *
 * Interface: one function. `computeCompliance(evidence, now)` → report.
 * Implementation: the entire status model — what counts as onboarding, how
 * COI expiry windows map to statuses, how reasons are worded, how invoice
 * totals aggregate. Callers learn nothing about any of it (SKILL.md: depth
 * is leverage at the interface).
 *
 * Status model (PLAN §1), evaluated as a strict priority ladder:
 *   1. incomplete    — no confirmed W-9 record; onboarding is not finished.
 *   2. action_needed — W-9 confirmed, but COI missing, unreadable, or expired.
 *   3. expiring      — COI expires within EXPIRY_WARN_DAYS (inclusive).
 *   4. good          — W-9 confirmed and COI valid beyond the warn window.
 *
 * Compliance is COMPUTED, never stored (PLAN §5.3): the report is a pure
 * function of confirmed records + documents + `now`, so it can never go
 * stale between writes.
 */

import type {
  ComplianceInput,
  ComplianceReport,
  ComplianceStatus,
} from './types';
import { daysBetween, formatDateLong, todayISO } from './dates';
import { formatCents } from './money';

/** COI expiry warn window, in days (inclusive). */
export const EXPIRY_WARN_DAYS = 30;

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/**
 * The status ladder, isolated so the model itself is testable in isolation:
 * `diff` is null when there is no readable COI expiry at all.
 */
export function deriveStatus(
  hasW9: boolean,
  diff: number | null,
): ComplianceStatus {
  if (!hasW9) return 'incomplete';
  if (diff === null) return 'action_needed';
  if (diff < 0) return 'action_needed';
  if (diff <= EXPIRY_WARN_DAYS) return 'expiring';
  return 'good';
}

function findCoiRecord(
  records: ComplianceInput['records'],
): Record<string, unknown> | null {
  for (const record of records) {
    if (record.kind !== 'coi') continue;
    const expiration = record.value?.expirationDate;
    if (typeof expiration === 'string' && expiration) return record.value;
  }
  return null;
}

function invoiceAggregate(records: ComplianceInput['records']): {
  count: number;
  totalCents: number | null;
} {
  let count = 0;
  let total = 0;
  let sawTotal = false;
  for (const record of records) {
    if (record.kind !== 'invoice') continue;
    count += 1;
    const value = record.value?.totalCents;
    if (typeof value === 'number' && Number.isFinite(value)) {
      total += value;
      sawTotal = true;
    }
  }
  return { count, totalCents: sawTotal ? total : null };
}

export function computeCompliance(input: ComplianceInput): ComplianceReport {
  const now = input.now ?? new Date();
  const today = todayISO(now);
  const reasons: string[] = [];

  const hasW9 = input.records.some((r) => r.kind === 'w9');
  const coiValue = findCoiRecord(input.records);
  const invoices = invoiceAggregate(input.records);

  // ── Evidence reading ─────────────────────────────────────────────────
  let coiExpiration: string | null = null;
  let daysToExpiry: number | null = null;
  let coiReadable = false;

  if (coiValue) {
    const raw = String(coiValue.expirationDate);
    coiExpiration = raw;
    const diff = daysBetween(today, raw);
    if (!Number.isNaN(diff)) {
      daysToExpiry = diff;
      coiReadable = true;
    }
  }

  const status = deriveStatus(hasW9, coiReadable ? daysToExpiry : null);

  // ── Reasons (human-readable; stable prefixes first) ──────────────────
  if (!hasW9) {
    reasons.push(
      'W-9 not confirmed — upload the form and confirm it in the review queue.',
    );
  }

  if (coiValue) {
    if (!coiReadable) {
      if (hasW9) {
        reasons.push(
          `Certificate of insurance on file but its expiry date ("${coiExpiration}") could not be read — re-confirm it.`,
        );
      }
    } else if (daysToExpiry! < 0) {
      const overdue = Math.abs(daysToExpiry!);
      reasons.push(
        `Certificate of insurance expired ${formatDateLong(coiExpiration)} (${plural(overdue, 'day')} ago) — request a current COI.`,
      );
    } else if (daysToExpiry! <= EXPIRY_WARN_DAYS) {
      reasons.push(
        `Certificate of insurance expires ${formatDateLong(coiExpiration)} — in ${plural(daysToExpiry!, 'day')}.`,
      );
    } else {
      reasons.push(
        `Certificate of insurance valid through ${formatDateLong(coiExpiration)} (${plural(daysToExpiry!, 'day')} out).`,
      );
    }
  } else if (hasW9) {
    reasons.push(
      'Certificate of insurance missing — request a current COI before paying this vendor.',
    );
  }

  if (invoices.count > 0) {
    const totalText =
      invoices.totalCents !== null
        ? `, ${formatCents(invoices.totalCents)} confirmed`
        : '';
    reasons.push(
      `${plural(invoices.count, 'invoice')} on record${totalText}.`,
    );
  }

  // Documents awaiting review never flip status, but they explain silence.
  const awaitingReview = input.documents.filter(
    (d) => d.status === 'pending' || d.status === 'review',
  ).length;
  if (awaitingReview > 0) {
    reasons.push(
      `${plural(awaitingReview, 'document')} awaiting review.`,
    );
  }

  return {
    status,
    reasons,
    hasW9,
    coiExpiration,
    daysToExpiry,
    invoiceCount: invoices.count,
    confirmedInvoiceTotalCents: invoices.totalCents,
  };
}