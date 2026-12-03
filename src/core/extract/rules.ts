/**
 * Deterministic, offline text extractors — one parser per document type.
 *
 * These operate on already-extracted *text* (a PDF's text layer via unpdf,
 * or a plain-text upload). They are the always-available fallback behind
 * `ExtractorPort`; the Gemini adapter is the opt-in upgrade for scanned
 * images and messy layouts (PLAN §4, category 4).
 *
 * Contract: never throw, never guess silently. Whatever the text evidences
 * comes back; everything else stays absent so the normalizer can compute
 * confidence and the review queue can ask a human.
 */

import type { DocumentType } from '../types';
import { parseDateInText } from '../dates';
import { parseFirstMoney } from '../money';

export interface RawExtraction {
  fields: Record<string, unknown>;
  /** Human-readable lines describing what matched (debug/review aids). */
  evidence: string[];
}

const EMPTY: RawExtraction = { fields: {}, evidence: [] };

function lineMatching(
  text: string,
  re: RegExp,
): { line: string; match: RegExpMatchArray } | null {
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(re);
    if (match) return { line: line.trim(), match };
  }
  return null;
}

function firstGroup(text: string, re: RegExp): string | null {
  const m = text.match(re);
  return m && m[1] ? m[1].trim() : null;
}

const COMPANY_SUFFIX_RE =
  /\b(llc|l\.l\.c|inc|incorporated|corp|corporation|co|company|ltd|limited|lp|llp|plc|gmbh|group|partners|enterprises|industries|services|solutions|supply|logistics|freight|media|electrical|construction)\b/i;

/**
 * Best-effort "who issued this": the first early line carrying a corporate
 * suffix ("LLC", "Logistics", "Co"…). Deliberately strict — a line without
 * a suffix signal yields null rather than a guess, so the normalizer's
 * confidence drops and a human reviews instead (rules.ts contract: never
 * guess silently).
 */
function detectIssuerName(text: string): string | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  for (const line of lines.slice(0, 12)) {
    if (line.length > 80) continue;
    if (
      COMPANY_SUFFIX_RE.test(line) &&
      !/invoice|certificate|form|w-?9|statement/i.test(line)
    ) {
      return line.replace(/\s{2,}/g, ' ');
    }
  }
  return null;
}

// ── W-9 ────────────────────────────────────────────────────────────────

function extractW9(text: string): RawExtraction {
  const fields: Record<string, unknown> = {};
  const evidence: string[] = [];

  const ein = firstGroup(text, /\b(\d{2}-\d{7})\b/);
  if (ein) {
    fields.ein = ein;
    evidence.push(`EIN ${ein}`);
  }

  const named =
    firstGroup(
      text,
      /(?:business name|taxable entity(?:'s)? name|name of entity|entity name|name)\s*[:\-]\s*([^\n]{2,80})/i,
    ) ?? detectIssuerName(text);
  if (named) {
    fields.businessName = named.trim();
    evidence.push(`business name "${named.trim()}"`);
  }

  const taxType = firstGroup(
    text,
    /check if applicable[^\n]*?(individual|sole proprietor|disregarded entity|partnership|corporation|c corporation|s corporation|trusts? estate|estate|limited liability company)/i,
  );
  if (taxType) {
    fields.federalTaxType = taxType.toLowerCase();
    evidence.push(`federal tax type "${taxType.toLowerCase()}"`);
  }

  if (/form w-?9/i.test(text)) evidence.push('W-9 form detected');
  return Object.keys(fields).length ? { fields, evidence } : EMPTY;
}

// ── Certificate of insurance ───────────────────────────────────────────

function extractCoi(text: string): RawExtraction {
  const fields: Record<string, unknown> = {};
  const evidence: string[] = [];

  const insurer = firstGroup(
    text,
    /(?:insurer|insurance company|underwritten by|issued by|carrier)\s*[:\-]?\s*([^\n]{2,80})/i,
  );
  if (insurer) {
    fields.insurer = insurer.trim();
    evidence.push(`insurer "${insurer.trim()}"`);
  }

  const policy = firstGroup(
    text,
    /policy (?:number|no\.?|#)\s*[:\-]?\s*([\w./-]{4,30})/i,
  );
  if (policy) {
    fields.policyNumber = policy.trim();
    evidence.push(`policy ${policy.trim()}`);
  }

  const effective = parseDateInText(
    firstGroup(
      text,
      /(?:effective date|policy effective|coverage begins?|inception date?)\s*[:\-]?\s*([^\n]{4,60})/i,
    ),
  );
  if (effective) {
    fields.effectiveDate = effective;
    evidence.push(`effective ${effective}`);
  }

  const expiration = parseDateInText(
    firstGroup(
      text,
      /(?:expiration date|expires?|policy period (?:ends?|through|to)|coverage (?:ends?|expires?|through))\s*[:\-]?\s*([^\n]{4,60})/i,
    ),
  );
  if (expiration) {
    fields.expirationDate = expiration;
    evidence.push(`expiration ${expiration}`);
  }

  const limitLine = lineMatching(
    text,
    /(each occurrence|per occurrence|general aggregate|aggregate limit|occurrence limit|per limit)/i,
  );
  if (limitLine) {
    const cents = parseFirstMoney(limitLine.line);
    if (cents !== null) {
      fields.eachOccurrenceLimitCents = cents;
      evidence.push(`limit on "${limitLine.match[0]}" line`);
    }
  }

  if (/certificate of insurance|\bcoi\b|insurance certificate/i.test(text)) {
    evidence.push('COI document detected');
  }
  return Object.keys(fields).length ? { fields, evidence } : EMPTY;
}

// ── Invoice ────────────────────────────────────────────────────────────

function extractInvoice(text: string): RawExtraction {
  const fields: Record<string, unknown> = {};
  const evidence: string[] = [];

  const number = firstGroup(
    text,
    /(?:invoice (?:number|no\.?|#)|bill (?:number|no\.?|#)|inv\s*#)\s*[:\-]?\s*([\w./-]{2,30})/i,
  );
  if (number) {
    fields.invoiceNumber = number.trim();
    evidence.push(`invoice ${number.trim()}`);
  }

  const invoiceDate = parseDateInText(
    firstGroup(
      text,
      /(?:invoice date|date of issue|billing date|issued(?: on)?)\s*[:\-]?\s*([^\n]{4,60})/i,
    ),
  );
  if (invoiceDate) {
    fields.invoiceDate = invoiceDate;
    evidence.push(`dated ${invoiceDate}`);
  }

  const dueDate = parseDateInText(
    firstGroup(
      text,
      /(?:due date|payment due|payable by|terms net \d+)[^\n]*?(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4}|[A-Za-z]{3,9}\.?\s+\d{1,2},?\s+\d{4})/i,
    ),
  );
  if (dueDate) {
    fields.dueDate = dueDate;
    evidence.push(`due ${dueDate}`);
  }

  const totalLine = lineMatching(
    text,
    /(?:total(?: amount)? (?:due|payable)|amount due|balance due|grand total|total)\s*[:\-]?\s*\$?\s*[\d,]+(?:\.\d{2})?/i,
  );
  if (totalLine) {
    const cents = parseFirstMoney(totalLine.line);
    if (cents !== null) {
      fields.totalCents = cents;
      evidence.push('total found');
    }
  }

  if (/\bUSD\b|US\$|\$\s?\d/i.test(text)) fields.currency = 'USD';

  const vendor = detectIssuerName(text);
  if (vendor) {
    fields.vendorName = vendor;
    evidence.push(`issuer "${vendor}"`);
  }

  if (/invoice/i.test(text)) evidence.push('invoice detected');
  return Object.keys(fields).length ? { fields, evidence } : EMPTY;
}

// ── Bank verification letter ───────────────────────────────────────────

function extractBankLetter(text: string): RawExtraction {
  const fields: Record<string, unknown> = {};
  const evidence: string[] = [];

  const bank = firstGroup(
    text,
    /(?:bank name|bank|financial institution)\s*[:\-]\s*([^\n]{2,80})/i,
  );
  if (bank) {
    fields.bankName = bank.trim();
    evidence.push(`bank "${bank.trim()}"`);
  }

  const last4 =
    firstGroup(
      text,
      /account (?:number )?(?:ending in|last (?:four|4) digits?)\s*[:\-]?\s*(\d{4})\b/i,
    ) ??
    firstGroup(text, /acct(?:ount)?[^\d\n]{0,16}(\d{4})\b/i);
  if (last4) {
    fields.accountLast4 = last4;
    evidence.push(`account ••••${last4}`);
  }

  const routing = firstGroup(
    text,
    /(?:routing (?:number|no\.?|aBA))\s*[:\-]?\s*(\d{9})\b/i,
  );
  if (routing) {
    fields.routingNumber = routing;
    evidence.push(`routing ${routing}`);
  }

  return Object.keys(fields).length ? { fields, evidence } : EMPTY;
}

// ── Public surface ─────────────────────────────────────────────────────

/** Parse already-extracted text according to the document's declared type. */
export function extractByType(
  docType: DocumentType,
  text: string | null | undefined,
): RawExtraction {
  if (!text || !text.trim()) return EMPTY;
  switch (docType) {
    case 'w9':
      return extractW9(text);
    case 'coi':
      return extractCoi(text);
    case 'invoice':
      return extractInvoice(text);
    case 'bank_letter':
      return extractBankLetter(text);
    case 'other':
      return EMPTY;
  }
}

const TYPE_SIGNALS: Record<Exclude<DocumentType, 'other'>, RegExp[]> = {
  w9: [
    /form w-?9/i,
    /employment tax identification/i,
    /backup withholding/i,
    /\b\d{2}-\d{7}\b/,
  ],
  coi: [
    /certificate of insurance/i,
    /insurance certificate/i,
    /certificate holder/i,
    /each occurrence/i,
  ],
  invoice: [/invoice/i, /amount due/i, /bill to/i, /remittance/i],
  bank_letter: [
    /routing number/i,
    /account number/i,
    /bank verification/i,
    /wire instructions/i,
  ],
};

/**
 * Best-effort document-type detection from raw text — used when a type was
 * not declared at upload, and by the demo seeder. Returns null when no
 * signal set dominates (score ≥ 2 required).
 */
export function detectDocType(
  text: string | null | undefined,
): DocumentType | null {
  if (!text) return null;
  let best: { type: DocumentType; score: number } | null = null;
  for (const [type, signals] of Object.entries(TYPE_SIGNALS) as [
    Exclude<DocumentType, 'other'>,
    RegExp[],
  ][]) {
    let score = 0;
    for (const signal of signals) if (signal.test(text)) score += 1;
    if (score > 0 && (!best || score > best.score)) {
      best = { type, score };
    }
  }
  return best && best.score >= 2 ? best.type : null;
}