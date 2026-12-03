import { describe, expect, it } from 'vitest';
import { computeCompliance, EXPIRY_WARN_DAYS } from './compliance';
import type { ComplianceInput } from './types';

/** Fixed "today": 2026-12-03 (UTC). */
const NOW = new Date(Date.UTC(2026, 11, 3));

const W9 = { kind: 'w9' as const, value: { ein: '47-1234567' } };
const coi = (expiration: string) => ({
  kind: 'coi' as const,
  value: { expirationDate: expiration },
});
const invoice = (totalCents?: number) => ({
  kind: 'invoice' as const,
  value: totalCents === undefined ? {} : { totalCents },
});
const docs = (
  statuses: ComplianceInput['documents'][number]['status'][],
): ComplianceInput['documents'] =>
  statuses.map((s) => ({ docType: 'coi' as const, status: s }));

function report(records: ComplianceInput['records'], documents: ComplianceInput['documents'] = []) {
  return computeCompliance({ documents, records, now: NOW });
}

describe('computeCompliance', () => {
  it('is incomplete without a confirmed W-9, even with valid insurance', () => {
    const r = report([coi('2027-06-30')]);
    expect(r.status).toBe('incomplete');
    expect(r.hasW9).toBe(false);
    expect(r.reasons.join(' ')).toMatch(/W-9 not confirmed/);
  });

  it('is action_needed when the W-9 exists but the COI is missing', () => {
    const r = report([W9]);
    expect(r.status).toBe('action_needed');
    expect(r.coiExpiration).toBeNull();
    expect(r.daysToExpiry).toBeNull();
    expect(r.reasons.join(' ')).toMatch(/Certificate of insurance missing/);
  });

  it('is good when the COI is valid beyond the warn window', () => {
    const r = report([W9, coi('2027-03-13')]); // +100 days
    expect(r.status).toBe('good');
    expect(r.daysToExpiry).toBe(100);
    expect(r.coiExpiration).toBe('2027-03-13');
  });

  it('is expiring inside the warn window, inclusive of the boundary', () => {
    expect(report([W9, coi('2027-01-01')]).status).toBe('expiring'); // +29
    expect(report([W9, coi('2027-01-02')]).status).toBe('expiring'); // +30 (boundary)
    expect(report([W9, coi('2027-01-03')]).status).toBe('good'); // +31
    expect(EXPIRY_WARN_DAYS).toBe(30);
  });

  it('is action_needed when the COI has expired', () => {
    const r = report([W9, coi('2026-11-23')]); // -10 days
    expect(r.status).toBe('action_needed');
    expect(r.daysToExpiry).toBe(-10);
    expect(r.reasons.join(' ')).toMatch(/expired .*10 days ago/);
  });

  it('treats an unreadable expiry as action_needed, not good', () => {
    const r = report([W9, { kind: 'coi', value: { expirationDate: 'TBD' } }]);
    expect(r.status).toBe('action_needed');
    expect(r.reasons.join(' ')).toMatch(/could not be read/);
  });

  it('aggregates confirmed invoice totals into the report and reasons', () => {
    const r = report([W9, coi('2027-06-30'), invoice(876275), invoice(10000)]);
    expect(r.invoiceCount).toBe(2);
    expect(r.confirmedInvoiceTotalCents).toBe(886275);
    expect(r.reasons.join(' ')).toMatch(/2 invoices on record, \$8,862\.75 confirmed/);
  });

  it('counts invoices even when totals are unknown', () => {
    const r = report([W9, coi('2027-06-30'), invoice()]);
    expect(r.invoiceCount).toBe(1);
    expect(r.confirmedInvoiceTotalCents).toBeNull();
  });

  it('mentions documents awaiting review without flipping a good status', () => {
    const r = report([W9, coi('2027-06-30')], docs(['review', 'pending']));
    expect(r.status).toBe('good');
    expect(r.reasons.join(' ')).toMatch(/2 documents awaiting review/);
  });

  it('stays incomplete when W-9 missing and COI expired', () => {
    const r = report([coi('2026-01-01')]);
    expect(r.status).toBe('incomplete');
    expect(r.reasons.join(' ')).toMatch(/expired/);
  });

  it('is a pure function of its inputs — same input, same report', () => {
    const input: ComplianceInput = {
      documents: [],
      records: [W9, coi('2027-01-15')],
      now: NOW,
    };
    expect(computeCompliance(input)).toEqual(computeCompliance(input));
  });
});