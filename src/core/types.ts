/**
 * Venora domain contract.
 *
 * This module is PURE TYPES — the vocabulary every module, port, and adapter
 * in the repo shares. No runtime imports (see AGENTS.md §4: core imports
 * nothing from server or app). Money is integer cents everywhere; dates are
 * ISO-8601 strings (`yyyy-mm-dd`) at every boundary.
 */

export const VENDOR_CATEGORIES = [
  'freight',
  'logistics',
  'supplies',
  'construction',
  'services',
  'media',
  'general',
] as const;

export const DOCUMENT_TYPES = [
  'w9',
  'coi',
  'invoice',
  'bank_letter',
  'other',
] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  w9: 'W-9 (tax form)',
  coi: 'Certificate of insurance',
  invoice: 'Invoice',
  bank_letter: 'Bank verification letter',
  other: 'Other document',
};

export const DOCUMENT_STATUS = [
  'pending',
  'review',
  'accepted',
  'failed',
] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUS)[number];

export const COMPLIANCE_STATUSES = [
  'good',
  'expiring',
  'action_needed',
  'incomplete',
] as const;
export type ComplianceStatus = (typeof COMPLIANCE_STATUSES)[number];

export const COMPLIANCE_STATUS_LABELS: Record<ComplianceStatus, string> = {
  good: 'Good standing',
  expiring: 'COI expiring',
  action_needed: 'Action needed',
  incomplete: 'Incomplete',
};

export const PROPOSAL_SOURCES = ['rules', 'ai', 'manual'] as const;
export type ProposalSource = (typeof PROPOSAL_SOURCES)[number];

export const RECORD_KINDS = ['w9', 'coi', 'invoice', 'bank'] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

/** A vendor in the registry. */
export interface Vendor {
  id: string;
  name: string;
  category: string;
  contactEmail: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}
export type NewVendor = {
  name: string;
  category?: string;
  contactEmail?: string | null;
  notes?: string | null;
};

/** An uploaded document attached to a vendor. */
export interface VendorDocument {
  id: string;
  vendorId: string;
  docType: DocumentType;
  title: string;
  storagePath: string;
  contentType: string;
  sizeBytes: number;
  status: DocumentStatus;
  uploadedAt: string;
  updatedAt: string;
}
export type NewDocument = Omit<
  VendorDocument,
  'id' | 'uploadedAt' | 'updatedAt'
>;

/**
 * Typed extraction output. Field names are a union across document types;
 * each parser fills only what its type can evidence. Anything beyond these
 * keys is tolerated (jsonb) but not relied upon.
 */
export interface ExtractedFields {
  // w9
  businessName?: string;
  ein?: string;
  // coi
  insurer?: string;
  policyNumber?: string;
  effectiveDate?: string;
  expirationDate?: string;
  eachOccurrenceLimitCents?: number;
  // invoice
  invoiceNumber?: string;
  invoiceDate?: string;
  dueDate?: string;
  totalCents?: number;
  currency?: string;
  vendorName?: string;
  // bank_letter
  bankName?: string;
  accountLast4?: string;
  routingNumber?: string;
  [key: string]: unknown;
}

/**
 * A suggestion produced by an extractor for one document. Proposals never
 * mutate compliance state on their own — a human applies them (PLAN §5.2).
 */
export interface ExtractionProposal {
  id: string;
  documentId: string;
  source: ProposalSource;
  fields: ExtractedFields;
  confidence: number; // 0..1
  notes: string[]; // anomaly / review hints, stable keys first
  createdAt: string;
  appliedAt: string | null;
}
export type NewProposal = Omit<
  ExtractionProposal,
  'id' | 'createdAt' | 'appliedAt'
>;

/** A human-confirmed fact about a vendor. The only input to compliance. */
export interface ComplianceRecord {
  id: string;
  vendorId: string;
  kind: RecordKind;
  value: Record<string, unknown>;
  documentId: string | null;
  confirmedAt: string;
}
export type NewRecord = Omit<ComplianceRecord, 'id' | 'confirmedAt'>;

/** The compliance engine's input: evidence, not status. */
export interface ComplianceInput {
  documents: Pick<VendorDocument, 'docType' | 'status'>[];
  records: Pick<ComplianceRecord, 'kind' | 'value'>[];
  now?: Date;
}

/** The compliance engine's output: one status, human-readable reasons. */
export interface ComplianceReport {
  status: ComplianceStatus;
  reasons: string[];
  hasW9: boolean;
  coiExpiration: string | null;
  daysToExpiry: number | null;
  invoiceCount: number;
  confirmedInvoiceTotalCents: number | null;
}