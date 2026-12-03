/**
 * Field specs — the shared contract between the review UI and the server
 * actions. Pure data + pure helpers (no React, no I/O): the UI renders
 * inputs from these specs, and the actions parse submitted form entries
 * back into `ExtractedFields` using the same kinds, so what a human sees
 * and what the record stores can never drift apart.
 *
 * Money inputs are dollars; specs carry the cents conversion. Dates are
 * ISO strings end to end.
 */

import type { DocumentType, ExtractedFields } from './types';
import { parseDate } from './dates';
import { parseMoneyToCents } from './money';

export type FieldKind = 'text' | 'date' | 'money';

export interface FieldSpec {
  key: keyof ExtractedFields & string;
  label: string;
  kind: FieldKind;
  placeholder?: string;
  /** Record-relevant fields only; display extras live in the proposal card. */
  primary?: boolean;
}

export const FIELD_SPECS: Record<DocumentType, FieldSpec[]> = {
  w9: [
    { key: 'businessName', label: 'Business name', kind: 'text', primary: true },
    { key: 'ein', label: 'EIN', kind: 'text', placeholder: '12-3456789', primary: true },
    { key: 'federalTaxType', label: 'Federal tax type', kind: 'text' },
  ],
  coi: [
    { key: 'expirationDate', label: 'Expiration date', kind: 'date', placeholder: 'yyyy-mm-dd', primary: true },
    { key: 'insurer', label: 'Insurer', kind: 'text', primary: true },
    { key: 'policyNumber', label: 'Policy number', kind: 'text' },
    { key: 'effectiveDate', label: 'Effective date', kind: 'date', placeholder: 'yyyy-mm-dd' },
    { key: 'eachOccurrenceLimitCents', label: 'Each-occurrence limit ($)', kind: 'money' },
  ],
  invoice: [
    { key: 'invoiceNumber', label: 'Invoice number', kind: 'text', primary: true },
    { key: 'totalCents', label: 'Total ($)', kind: 'money', primary: true },
    { key: 'invoiceDate', label: 'Invoice date', kind: 'date', placeholder: 'yyyy-mm-dd' },
    { key: 'dueDate', label: 'Due date', kind: 'date', placeholder: 'yyyy-mm-dd' },
    { key: 'currency', label: 'Currency', kind: 'text' },
    { key: 'vendorName', label: 'Issued by', kind: 'text' },
  ],
  bank_letter: [
    { key: 'bankName', label: 'Bank name', kind: 'text', primary: true },
    { key: 'accountLast4', label: 'Account (last 4)', kind: 'text' },
    { key: 'routingNumber', label: 'Routing number', kind: 'text' },
  ],
  other: [],
};

/** Render a stored field value as an input's string value. */
export function inputValueFor(
  fields: ExtractedFields,
  spec: FieldSpec,
): string {
  const value = fields[spec.key];
  if (value === undefined || value === null) return '';
  if (spec.kind === 'money' && typeof value === 'number') {
    return (value / 100).toFixed(2);
  }
  return String(value);
}

export interface ParsedFieldsResult {
  fields: ExtractedFields;
  /** Form key that failed to parse, for a friendly redirect. */
  errorKey?: string;
}

/**
 * Parse submitted `field:<key>` form entries according to the specs.
 * Money strings → cents; date strings must parse to ISO or raise
 * `errorKey`. Empty strings are skipped (a human cleared the field).
 */
export function fieldsFromEntries(
  docType: DocumentType,
  entries: Iterable<[string, string]>,
): ParsedFieldsResult {
  const specs = FIELD_SPECS[docType] ?? [];
  const byKey = new Map(entries);
  const fields: ExtractedFields = {};
  for (const spec of specs) {
    const raw = byKey.get(`field:${spec.key}`);
    if (raw === undefined) continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (spec.kind === 'money') {
      const cents = parseMoneyToCents(trimmed);
      if (cents === null) return { fields, errorKey: spec.key };
      fields[spec.key] = cents;
    } else if (spec.kind === 'date') {
      const iso = parseDate(trimmed);
      if (!iso) return { fields, errorKey: spec.key };
      fields[spec.key] = iso;
    } else {
      fields[spec.key] = trimmed;
    }
  }
  return { fields };
}