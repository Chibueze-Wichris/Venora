/**
 * Normalization: raw rule/AI output → proposal-grade fields.
 *
 * Turns whatever a parser evidenced into typed `ExtractedFields`, computes a
 * `confidence` (share of the type's key fields found), and raises anomaly
 * `notes` (name mismatches, past-dated expiries, implausible values). Note
 * keys are stable strings a UI can map; everything else is human prose.
 *
 * Pure — no I/O, no clock beyond an injected `today`.
 */

import type { DocumentType, ExtractedFields } from '../types';
import { parseDate, todayISO } from '../dates';
import { parseMoneyToCents } from '../money';
import { NAME_MISMATCH_THRESHOLD, nameSimilarity } from './similarity';
import type { RawExtraction } from './rules';

export interface NormalizedExtraction {
  fields: ExtractedFields;
  confidence: number;
  notes: string[];
}

/** Key fields per document type — what a complete extraction must evidence. */
const KEY_FIELDS: Record<DocumentType, (keyof ExtractedFields)[]> = {
  w9: ['businessName', 'ein'],
  coi: ['expirationDate', 'insurer'],
  invoice: ['invoiceNumber', 'totalCents'],
  bank_letter: ['bankName'],
  other: [],
};

function str(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizeExtraction(
  docType: DocumentType,
  raw: RawExtraction,
  options: { vendorName?: string | null; today?: string } = {},
): NormalizedExtraction {
  const notes: string[] = [];
  const fields: ExtractedFields = {};
  const today = options.today ?? todayISO();

  // ── Type-specific shaping ────────────────────────────────────────────
  const businessName = str(raw.fields.businessName);
  if (businessName) fields.businessName = businessName;

  const ein = str(raw.fields.ein);
  if (ein) {
    if (/^\d{2}-\d{7}$/.test(ein)) fields.ein = ein;
    else notes.push(`ein_unreadable:"${ein}"`);
  }

  const federalTaxType = str(raw.fields.federalTaxType);
  if (federalTaxType) fields.federalTaxType = federalTaxType;

  const insurer = str(raw.fields.insurer);
  if (insurer) fields.insurer = insurer;

  const policyNumber = str(raw.fields.policyNumber);
  if (policyNumber) fields.policyNumber = policyNumber;

  const effectiveDate = parseDate(str(raw.fields.effectiveDate));
  if (effectiveDate) fields.effectiveDate = effectiveDate;
  else if (str(raw.fields.effectiveDate))
    notes.push(`effective_date_unreadable:"${str(raw.fields.effectiveDate)}"`);

  const expirationDate = parseDate(str(raw.fields.expirationDate));
  if (expirationDate) {
    fields.expirationDate = expirationDate;
    if (expirationDate < today) {
      notes.push('expiration_date_in_past');
    }
    if (effectiveDate && effectiveDate >= expirationDate) {
      notes.push('effective_not_before_expiration');
    }
  } else if (str(raw.fields.expirationDate)) {
    notes.push(`expiration_date_unreadable:"${str(raw.fields.expirationDate)}"`);
  }

  const limitCents =
    typeof raw.fields.eachOccurrenceLimitCents === 'number'
      ? (raw.fields.eachOccurrenceLimitCents as number)
      : parseMoneyToCents(str(raw.fields.eachOccurrenceLimitCents));
  if (limitCents !== null && limitCents > 0) {
    fields.eachOccurrenceLimitCents = limitCents;
  }

  const invoiceNumber = str(raw.fields.invoiceNumber);
  if (invoiceNumber) fields.invoiceNumber = invoiceNumber;

  const invoiceDate = parseDate(str(raw.fields.invoiceDate));
  if (invoiceDate) fields.invoiceDate = invoiceDate;

  const dueDate = parseDate(str(raw.fields.dueDate));
  if (dueDate) fields.dueDate = dueDate;

  const totalCents =
    typeof raw.fields.totalCents === 'number'
      ? (raw.fields.totalCents as number)
      : parseMoneyToCents(str(raw.fields.totalCents));
  if (totalCents !== null) {
    if (totalCents <= 0) notes.push('nonpositive_total');
    else fields.totalCents = totalCents;
  }

  const currency = str(raw.fields.currency);
  if (currency) fields.currency = currency;

  const vendorName = str(raw.fields.vendorName);
  if (vendorName) fields.vendorName = vendorName;

  const bankName = str(raw.fields.bankName);
  if (bankName) fields.bankName = bankName;

  const accountLast4 = str(raw.fields.accountLast4);
  if (accountLast4) {
    if (/^\d{4}$/.test(accountLast4)) fields.accountLast4 = accountLast4;
    else notes.push(`account_last4_unreadable:"${accountLast4}"`);
  }

  const routingNumber = str(raw.fields.routingNumber);
  if (routingNumber) {
    if (/^\d{9}$/.test(routingNumber)) fields.routingNumber = routingNumber;
    else notes.push(`routing_number_unreadable:"${routingNumber}"`);
  }

  // ── Cross-checks ─────────────────────────────────────────────────────
  const docEntityName = fields.businessName ?? fields.vendorName ?? null;
  if (docEntityName && options.vendorName) {
    const score = nameSimilarity(docEntityName, options.vendorName);
    if (score < NAME_MISMATCH_THRESHOLD) {
      notes.push(
        `name_mismatch: document entity "${docEntityName}" vs vendor "${options.vendorName}"`,
      );
    }
  }

  // ── Confidence: share of key fields present ──────────────────────────
  const keys = KEY_FIELDS[docType] ?? [];
  let confidence = 0;
  if (keys.length > 0) {
    const found = keys.filter((key) => fields[key] !== undefined).length;
    confidence = found / keys.length;
    if (confidence < 1) {
      const missing = keys
        .filter((key) => fields[key] === undefined)
        .join(', ');
      notes.push(`missing_key_fields: ${missing}`);
    }
  } else {
    confidence = Object.keys(fields).length > 0 ? 0.5 : 0;
  }
  if (notes.some((n) => n.startsWith('name_mismatch'))) {
    confidence = Math.max(0, confidence - 0.2);
  }

  return { fields, confidence: Math.round(confidence * 100) / 100, notes };
}