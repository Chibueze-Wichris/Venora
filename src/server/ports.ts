/**
 * THE SEAMS — every external dependency crosses exactly one of these ports.
 *
 * Per docs/protocol/DEEPENING.md: one adapter means a hypothetical seam,
 * two means a real one. Each port here has two justified adapters
 * (production + dev/test substitute) or will get one the moment tests
 * inject a stub. Ports are async and I/O-shaped; `src/core` never sees
 * them — domain logic stays pure.
 */

import type {
  ComplianceRecord,
  DocumentStatus,
  DocumentType,
  ExtractedFields,
  ExtractionProposal,
  NewDocument,
  NewProposal,
  NewRecord,
  NewVendor,
  ProposalSource,
  Vendor,
  VendorDocument,
} from '@/core/types';

// ── Data seam ──────────────────────────────────────────────────────────
// Adapters: SupabaseStore (production) · MemoryStore (dev/test).
// CRUD-shaped by design (PLAN §5.1 candidate B, bounded): aggregates only,
// no join-optimised methods — read-optimised views live in DocumentService.

export interface VendorPatch {
  name?: string;
  category?: string;
  contactEmail?: string | null;
  notes?: string | null;
}

export interface DocumentPatch {
  status?: DocumentStatus;
  docType?: DocumentType;
  title?: string;
}

export interface ProposalFilter {
  documentId?: string;
  /** true → only applied, false → only unapplied, omit → all. */
  applied?: boolean;
}

export interface VenoraStore {
  listVendors(): Promise<Vendor[]>;
  getVendor(id: string): Promise<Vendor | null>;
  createVendor(input: NewVendor): Promise<Vendor>;
  updateVendor(id: string, patch: VendorPatch): Promise<Vendor | null>;
  deleteVendor(id: string): Promise<boolean>;

  listDocuments(vendorId?: string): Promise<VendorDocument[]>;
  getDocument(id: string): Promise<VendorDocument | null>;
  createDocument(input: NewDocument): Promise<VendorDocument>;
  updateDocument(
    id: string,
    patch: DocumentPatch,
  ): Promise<VendorDocument | null>;

  listProposals(filter?: ProposalFilter): Promise<ExtractionProposal[]>;
  getProposal(id: string): Promise<ExtractionProposal | null>;
  createProposal(input: NewProposal): Promise<ExtractionProposal>;
  markProposalApplied(id: string): Promise<ExtractionProposal | null>;

  listRecords(vendorId?: string): Promise<ComplianceRecord[]>;
  createRecord(input: NewRecord): Promise<ComplianceRecord>;
}

// ── File seam ──────────────────────────────────────────────────────────
// Adapters: SupabaseFiles (production Storage) · LocalFiles (dev/test disk).

export interface StoredFile {
  bytes: Uint8Array;
  contentType: string;
}

export interface FileStore {
  put(path: string, bytes: Uint8Array, contentType: string): Promise<void>;
  get(path: string): Promise<StoredFile | null>;
  remove(path: string): Promise<void>;
}

// ── Extraction seam ────────────────────────────────────────────────────
// Adapters: RulesExtractor (in-process, always available) · AiExtractor
// (true-external Gemini, opt-in) · stubs in tests. PLAN §5.2 candidate C:
// extraction produces proposals; humans apply them.

export interface ExtractInput {
  docType: DocumentType;
  filename: string;
  contentType: string;
  bytes: Uint8Array;
  /** Pre-extracted text (null for images/scans); service fills this in. */
  text: string | null;
}

export interface ExtractContext {
  vendorName?: string | null;
  today?: string;
}

export interface ExtractResult {
  source: ProposalSource;
  fields: ExtractedFields;
  confidence: number;
  notes: string[];
  /** The text the extraction was based on, for the review UI. */
  textUsed: string | null;
}

export interface ExtractorPort {
  readonly source: ProposalSource;
  available(): boolean;
  extract(
    input: ExtractInput,
    context?: ExtractContext,
  ): Promise<ExtractResult | null>;
}