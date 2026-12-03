import { describe, expect, it } from 'vitest';
import { normalizeExtraction } from './normalize';
import { extractByType } from './rules';

const COI_TEXT = `CERTIFICATE OF INSURANCE
Insurer: Atlantic Mutual Insurance Company
Policy Number: POL-2026-884310
Effective Date: 01/15/2026
Expiration Date: 01/15/2027
Each Occurrence   $1,000,000
`;

const TODAY = '2026-12-03';

describe('normalizeExtraction', () => {
  it('scores a complete COI at confidence 1 with no notes', () => {
    const raw = extractByType('coi', COI_TEXT);
    const out = normalizeExtraction('coi', raw, { today: TODAY });
    expect(out.confidence).toBe(1);
    expect(out.notes).toEqual([]);
    expect(out.fields.expirationDate).toBe('2027-01-15');
    expect(out.fields.eachOccurrenceLimitCents).toBe(100000000);
  });

  it('flags an expiry already in the past', () => {
    const raw = extractByType(
      'coi',
      COI_TEXT.replace('01/15/2027', '01/15/2026'),
    );
    const out = normalizeExtraction('coi', raw, { today: TODAY });
    expect(out.notes).toContain('expiration_date_in_past');
  });

  it('penalises confidence on a name mismatch against the vendor', () => {
    const raw = extractByType(
      'invoice',
      `INVOICE
Bluewater Logistics LLC
Invoice Number: INV-1
Amount Due: $100.00
`,
    );
    const out = normalizeExtraction('invoice', raw, {
      vendorName: 'Apex Office Supply',
      today: TODAY,
    });
    const mismatch = out.notes.find((n) => n.startsWith('name_mismatch'));
    expect(mismatch).toBeDefined();
    expect(mismatch).toContain('Bluewater Logistics LLC');
    expect(mismatch).toContain('Apex Office Supply');
    expect(out.confidence).toBeLessThan(1);
  });

  it('reports missing key fields instead of failing silently', () => {
    const raw = extractByType(
      'invoice',
      `INVOICE
Amount Due: $100.00
`,
    );
    const out = normalizeExtraction('invoice', raw, { today: TODAY });
    expect(out.fields.totalCents).toBe(10000);
    expect(out.fields.invoiceNumber).toBeUndefined();
    expect(out.confidence).toBe(0.5);
    expect(
      out.notes.some((n) => n.startsWith('missing_key_fields')),
    ).toBe(true);
  });

  it('rejects malformed identifiers with a readable note', () => {
    const out = normalizeExtraction(
      'w9',
      { fields: { ein: '47-123', businessName: 'Acme Co' }, evidence: [] },
      { today: TODAY },
    );
    expect(out.fields.ein).toBeUndefined();
    expect(out.notes).toContain('ein_unreadable:"47-123"');
  });

  it('never emits a nonpositive invoice total', () => {
    const out = normalizeExtraction(
      'invoice',
      { fields: { invoiceNumber: 'INV-9', totalCents: 0 }, evidence: [] },
      { today: TODAY },
    );
    expect(out.fields.totalCents).toBeUndefined();
    expect(out.notes).toContain('nonpositive_total');
  });
});