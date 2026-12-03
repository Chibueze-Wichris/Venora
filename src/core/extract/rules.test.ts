import { describe, expect, it } from 'vitest';
import { detectDocType, extractByType } from './rules';

const W9_TEXT = `Form W-9 (Rev. March 2024)
Department of the Treasury — Internal Revenue Service
Request for Taxpayer Identification Number and Certification

1  Name/entity as shown on return
   Business name: Meridian Freight Co.

2  Federal tax status — check if applicable: individual, sole proprietor,
   disregarded entity, partnership, or corporation

Taxpayer Identification Number
Employer identification number (EIN): 47-1234567
`;

const COI_TEXT = `CERTIFICATE OF INSURANCE

Insurer: Atlantic Mutual Insurance Company
Policy Number: POL-2026-884310
Certificate Holder: Acme Operations LLC

Effective Date: 01/15/2026
Expiration Date: 01/15/2027

Coverage limits
Each Occurrence   $1,000,000
General Aggregate $2,000,000
`;

const INVOICE_TEXT = `INVOICE

Bluewater Logistics LLC
1400 Harbor Way, Suite 200

Invoice Number: INV-2026-0442
Invoice Date: November 3, 2026
Due Date: December 3, 2026

Description                     Amount
Freight — Q4 lanes              $8,450.00
Fuel surcharge                    $312.75

Amount Due: $8,762.75
`;

const BANK_TEXT = `BANK VERIFICATION LETTER

Bank Name: First Commercial Trust NA
Routing Number: 021000021
Account Number ending in 4321

For wire instructions, contact treasury@example.example
`;

describe('extractByType — W-9', () => {
  it('captures EIN, business name, and tax type', () => {
    const { fields } = extractByType('w9', W9_TEXT);
    expect(fields.ein).toBe('47-1234567');
    expect(fields.businessName).toBe('Meridian Freight Co.');
    expect(fields.federalTaxType).toBeDefined();
  });

  it('returns nothing for a blank document', () => {
    expect(extractByType('w9', '   ').fields).toEqual({});
    expect(extractByType('w9', null).fields).toEqual({});
  });
});

describe('extractByType — COI', () => {
  it('captures insurer, policy, dates, and occurrence limit', () => {
    const { fields } = extractByType('coi', COI_TEXT);
    expect(fields.insurer).toBe('Atlantic Mutual Insurance Company');
    expect(fields.policyNumber).toBe('POL-2026-884310');
    expect(fields.effectiveDate).toBe('2026-01-15');
    expect(fields.expirationDate).toBe('2027-01-15');
    expect(fields.eachOccurrenceLimitCents).toBe(100000000);
  });
});

describe('extractByType — invoice', () => {
  it('captures number, dates, total, and issuer', () => {
    const { fields } = extractByType('invoice', INVOICE_TEXT);
    expect(fields.invoiceNumber).toBe('INV-2026-0442');
    expect(fields.invoiceDate).toBe('2026-11-03');
    expect(fields.dueDate).toBe('2026-12-03');
    expect(fields.totalCents).toBe(876275);
    expect(fields.currency).toBe('USD');
    expect(fields.vendorName).toBe('Bluewater Logistics LLC');
  });
});

describe('extractByType — bank letter', () => {
  it('captures bank, last four, and routing number', () => {
    const { fields } = extractByType('bank_letter', BANK_TEXT);
    expect(fields.bankName).toBe('First Commercial Trust NA');
    expect(fields.accountLast4).toBe('4321');
    expect(fields.routingNumber).toBe('021000021');
  });
});

describe('extractByType — hygiene', () => {
  it('never invents fields from unrelated text', () => {
    const { fields } = extractByType('w9', 'The weather was lovely in Lagos.');
    expect(fields.ein).toBeUndefined();
    expect(fields.businessName).toBeUndefined();
  });

  it('treats "other" as manual-only', () => {
    expect(extractByType('other', W9_TEXT).fields).toEqual({});
  });
});

describe('detectDocType', () => {
  it('recognises each fixture', () => {
    expect(detectDocType(W9_TEXT)).toBe('w9');
    expect(detectDocType(COI_TEXT)).toBe('coi');
    expect(detectDocType(INVOICE_TEXT)).toBe('invoice');
    expect(detectDocType(BANK_TEXT)).toBe('bank_letter');
  });

  it('returns null when signals are weak', () => {
    expect(detectDocType('hello there')).toBeNull();
    expect(detectDocType(null)).toBeNull();
  });
});