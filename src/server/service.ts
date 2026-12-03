/**
 * DEEP MODULE #2 — the document service.
 *
 * Interface: seven methods covering the whole product loop —
 * intake → attach (store + extract + propose) → manual entry → review
 * (apply/reject) → dashboard → vendor detail → queue.
 * Implementation: file storage, text extraction, extractor composition,
 * field→record mapping, compliance computation, aggregation. Callers (RSC
 * pages, server actions, tests) cross one seam and learn nothing else.
 *
 * Everything is injected: store, files, extractor, clock, id generator.
 * That is what makes the loop testable end-to-end with stubs (SKILL.md:
 * accept dependencies, don't create them).
 */

import { randomUUID } from 'node:crypto';
import type {
  ComplianceRecord,
  ComplianceReport,
  ComplianceStatus,
  DocumentType,
  ExtractedFields,
  ExtractionProposal,
  NewVendor,
  RecordKind,
  Vendor,
  VendorDocument,
} from '@/core/types';
import { DOCUMENT_TYPE_LABELS } from '@/core/types';
import { computeCompliance } from '@/core/compliance';
import { todayISO } from '@/core/dates';
import { detectDocType } from '@/core/extract/rules';
import { normalizeExtraction } from '@/core/extract/normalize';
import type { FileStore, VenoraStore } from './ports';
import type { ExtractorPort } from './ports';
import { extractTextFromUpload } from './text';

export class ServiceError extends Error {
  constructor(
    public readonly code:
      | 'name_required'
      | 'vendor_not_found'
      | 'document_not_found'
      | 'proposal_not_found'
      | 'proposal_already_applied'
      | 'no_fields',
    message?: string,
  ) {
    super(message ?? code);
    this.name = 'ServiceError';
  }
}

export interface ServiceDeps {
  store: VenoraStore;
  files: FileStore;
  extractor: ExtractorPort;
  now?: () => Date;
  id?: () => string;
}

// ── helpers (private to the implementation, per SKILL.md) ──────────────

function pickDefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'string' && !value.trim()) continue;
    out[key] = value;
  }
  return out as T;
}

function extensionFromFilename(filename: string): string {
  const m = filename.match(/\.[A-Za-z0-9]{1,8}$/);
  return m ? m[0].toLowerCase() : '';
}

function extensionFromContentType(contentType: string): string {
  if (/pdf/i.test(contentType)) return '.pdf';
  if (/^image\/png/i.test(contentType)) return '.png';
  if (/^image\/jpe?g/i.test(contentType)) return '.jpg';
  if (/^image\//i.test(contentType)) return '.img';
  if (/text\/plain/i.test(contentType)) return '.txt';
  return '';
}

function titleFromFilename(filename: string): string {
  // Underscores humanise; dashes survive (invoice numbers like MF-2026-1180).
  const base = filename.replace(/\.[A-Za-z0-9]{1,8}$/, '').replace(/_+/g, ' ');
  return base.trim().replace(/\s{2,}/g, ' ').slice(0, 120);
}

/**
 * Confirmed-fields → compliance record mapping. Returns null when the
 * confirmed fields cannot evidence a record of any kind (e.g. an "other"
 * document, or a COI without an expiry).
 */
export function recordsForProposal(
  docType: DocumentType,
  fields: ExtractedFields,
): { kind: RecordKind; value: Record<string, unknown> } | null {
  switch (docType) {
    case 'w9': {
      const value = pickDefined({
        ein: fields.ein,
        businessName: fields.businessName,
        federalTaxType: fields.federalTaxType,
      });
      if (Object.keys(value).length === 0) return null;
      return { kind: 'w9', value };
    }
    case 'coi': {
      if (typeof fields.expirationDate !== 'string') return null;
      const value = pickDefined({
        expirationDate: fields.expirationDate,
        insurer: fields.insurer,
        policyNumber: fields.policyNumber,
        effectiveDate: fields.effectiveDate,
        eachOccurrenceLimitCents: fields.eachOccurrenceLimitCents,
      });
      return { kind: 'coi', value };
    }
    case 'invoice': {
      if (
        typeof fields.totalCents !== 'number' &&
        typeof fields.invoiceNumber !== 'string'
      ) {
        return null;
      }
      const value = pickDefined({
        invoiceNumber: fields.invoiceNumber,
        invoiceDate: fields.invoiceDate,
        dueDate: fields.dueDate,
        totalCents: fields.totalCents,
        currency: fields.currency,
        vendorName: fields.vendorName,
      });
      return { kind: 'invoice', value };
    }
    case 'bank_letter': {
      if (typeof fields.bankName !== 'string') return null;
      const value = pickDefined({
        bankName: fields.bankName,
        accountLast4: fields.accountLast4,
        routingNumber: fields.routingNumber,
      });
      return { kind: 'bank', value };
    }
    case 'other':
      return null;
  }
}

// ── read-model shapes returned to the UI ───────────────────────────────

export interface VendorSummary {
  vendor: Vendor;
  report: ComplianceReport;
  documentCount: number;
  awaitingReview: number;
}

export interface DashboardData {
  vendors: VendorSummary[];
  counts: Record<ComplianceStatus, number>;
  reviewCount: number;
  totals: { vendors: number; documents: number; confirmedRecords: number };
}

export interface ReviewQueueItem {
  document: VendorDocument;
  vendor: Vendor;
  proposal: ExtractionProposal | null;
}

export interface VendorDetail {
  vendor: Vendor;
  report: ComplianceReport;
  documents: VendorDocument[];
  /** Latest unapplied-or-applied proposal per document, keyed by document id. */
  proposalsByDocument: Map<string, ExtractionProposal>;
  records: ComplianceRecord[];
}

export interface AttachResult {
  document: VendorDocument;
  proposal: ExtractionProposal | null;
  textExtracted: boolean;
}

// ── the service ────────────────────────────────────────────────────────

export class DocumentService {
  private store: VenoraStore;
  private files: FileStore;
  private extractor: ExtractorPort;
  private now: () => Date;
  private id: () => string;

  constructor(deps: ServiceDeps) {
    this.store = deps.store;
    this.files = deps.files;
    this.extractor = deps.extractor;
    this.now = deps.now ?? (() => new Date());
    this.id = deps.id ?? (() => randomUUID());
  }

  // ── writes ───────────────────────────────────────────────────────────

  async intakeVendor(input: NewVendor): Promise<Vendor> {
    if (!input.name || !input.name.trim()) {
      throw new ServiceError('name_required');
    }
    return this.store.createVendor(input);
  }

  async attachDocument(input: {
    vendorId: string;
    docType: DocumentType | 'auto';
    title?: string;
    filename: string;
    contentType: string;
    bytes: Uint8Array;
  }): Promise<AttachResult> {
    const vendor = await this.store.getVendor(input.vendorId);
    if (!vendor) throw new ServiceError('vendor_not_found');

    const text = await extractTextFromUpload(input.contentType, input.bytes);
    const docType: DocumentType =
      input.docType === 'auto' ? detectDocType(text) ?? 'other' : input.docType;

    const documentId = this.id();
    const ext =
      extensionFromFilename(input.filename) ||
      extensionFromContentType(input.contentType);
    const storagePath = `${input.vendorId}/${documentId}${ext}`;
    await this.files.put(storagePath, input.bytes, input.contentType);

    let document = await this.store.createDocument({
      vendorId: input.vendorId,
      docType,
      title:
        input.title?.trim() ||
        titleFromFilename(input.filename) ||
        DOCUMENT_TYPE_LABELS[docType],
      storagePath,
      contentType: input.contentType,
      sizeBytes: input.bytes.byteLength,
      status: 'pending',
    });

    const result = await this.extractor.extract(
      {
        docType,
        filename: input.filename,
        contentType: input.contentType,
        bytes: input.bytes,
        text,
      },
      { vendorName: vendor.name, today: todayISO(this.now()) },
    );

    let proposal: ExtractionProposal | null = null;
    if (result) {
      proposal = await this.store.createProposal({
        documentId: document.id,
        source: result.source,
        fields: result.fields,
        confidence: result.confidence,
        notes: result.notes,
      });
      document =
        (await this.store.updateDocument(document.id, { status: 'review' })) ??
        document;
    }

    return { document, proposal, textExtracted: text !== null };
  }

  /** Human-typed fields for a document the machines could not read. */
  async createManualProposal(
    documentId: string,
    fields: ExtractedFields,
  ): Promise<ExtractionProposal> {
    const document = await this.store.getDocument(documentId);
    if (!document) throw new ServiceError('document_not_found');
    const clean = pickDefined({ ...fields });
    if (Object.keys(clean).length === 0) {
      throw new ServiceError('no_fields');
    }
    const normalized = normalizeExtraction(
      document.docType,
      { fields: clean, evidence: [] },
      { today: todayISO(this.now()) },
    );
    const proposal = await this.store.createProposal({
      documentId,
      source: 'manual',
      fields: normalized.fields,
      confidence: Math.max(normalized.confidence, 0.9),
      notes: [...normalized.notes, 'manually_entered'],
    });
    if (document.status === 'pending') {
      await this.store.updateDocument(documentId, { status: 'review' });
    }
    return proposal;
  }

  async applyReview(input: {
    proposalId: string;
    /** Human edits win over the proposal's fields. */
    fields?: ExtractedFields;
    accept?: boolean;
  }): Promise<{
    proposal: ExtractionProposal;
    document: VendorDocument;
    records: ComplianceRecord[];
  }> {
    const accept = input.accept !== false;
    const proposal = await this.store.getProposal(input.proposalId);
    if (!proposal) throw new ServiceError('proposal_not_found');
    if (proposal.appliedAt) throw new ServiceError('proposal_already_applied');
    const document = await this.store.getDocument(proposal.documentId);
    if (!document) throw new ServiceError('document_not_found');

    if (!accept) {
      const failed = await this.store.updateDocument(document.id, {
        status: 'failed',
      });
      return { proposal, document: failed ?? document, records: [] };
    }

    const merged = pickDefined({
      ...proposal.fields,
      ...(input.fields ?? {}),
    });
    const spec = recordsForProposal(document.docType, merged);

    const records: ComplianceRecord[] = [];
    if (spec) {
      records.push(
        await this.store.createRecord({
          vendorId: document.vendorId,
          kind: spec.kind,
          value: spec.value,
          documentId: document.id,
        }),
      );
    }

    const applied = await this.store.markProposalApplied(proposal.id);
    const accepted = await this.store.updateDocument(document.id, {
      status: 'accepted',
    });
    return {
      proposal: applied ?? proposal,
      document: accepted ?? document,
      records,
    };
  }

  async removeVendor(id: string): Promise<boolean> {
    const documents = await this.store.listDocuments(id);
    const removed = await this.store.deleteVendor(id);
    if (removed) {
      for (const doc of documents) {
        await this.files.remove(doc.storagePath).catch(() => undefined);
      }
    }
    return removed;
  }

  // ── reads ────────────────────────────────────────────────────────────

  async dashboard(): Promise<DashboardData> {
    const [vendors, documents, records] = await Promise.all([
      this.store.listVendors(),
      this.store.listDocuments(),
      this.store.listRecords(),
    ]);

    const docsByVendor = new Map<string, VendorDocument[]>();
    for (const doc of documents) {
      const list = docsByVendor.get(doc.vendorId) ?? [];
      list.push(doc);
      docsByVendor.set(doc.vendorId, list);
    }
    const recordsByVendor = new Map<string, ComplianceRecord[]>();
    for (const record of records) {
      const list = recordsByVendor.get(record.vendorId) ?? [];
      list.push(record);
      recordsByVendor.set(record.vendorId, list);
    }

    const now = this.now();
    const vendorSummaries: VendorSummary[] = vendors.map((vendor) => {
      const vendorDocs = docsByVendor.get(vendor.id) ?? [];
      const vendorRecords = recordsByVendor.get(vendor.id) ?? [];
      const report = computeCompliance({
        documents: vendorDocs,
        records: vendorRecords,
        now,
      });
      return {
        vendor,
        report,
        documentCount: vendorDocs.length,
        awaitingReview: vendorDocs.filter(
          (d) => d.status === 'pending' || d.status === 'review',
        ).length,
      };
    });

    const counts: Record<ComplianceStatus, number> = {
      good: 0,
      expiring: 0,
      action_needed: 0,
      incomplete: 0,
    };
    for (const summary of vendorSummaries) counts[summary.report.status] += 1;

    const reviewCount = documents.filter(
      (d) => d.status === 'pending' || d.status === 'review',
    ).length;

    return {
      vendors: vendorSummaries,
      counts,
      reviewCount,
      totals: {
        vendors: vendors.length,
        documents: documents.length,
        confirmedRecords: records.length,
      },
    };
  }

  async reviewQueue(): Promise<ReviewQueueItem[]> {
    const [documents, vendors, proposals] = await Promise.all([
      this.store.listDocuments(),
      this.store.listVendors(),
      this.store.listProposals({ applied: false }),
    ]);
    const vendorById = new Map(vendors.map((v) => [v.id, v]));
    const proposalByDocument = new Map<string, ExtractionProposal>();
    for (const proposal of proposals) {
      // listProposals is newest-first: keep the latest unapplied proposal.
      if (!proposalByDocument.has(proposal.documentId)) {
        proposalByDocument.set(proposal.documentId, proposal);
      }
    }
    const items: ReviewQueueItem[] = [];
    for (const document of documents) {
      if (document.status !== 'pending' && document.status !== 'review') {
        continue;
      }
      const vendor = vendorById.get(document.vendorId);
      if (!vendor) continue;
      items.push({
        document,
        vendor,
        proposal: proposalByDocument.get(document.id) ?? null,
      });
    }
    return items;
  }

  async vendorDetail(id: string): Promise<VendorDetail | null> {
    const vendor = await this.store.getVendor(id);
    if (!vendor) return null;
    const [documents, records, proposals] = await Promise.all([
      this.store.listDocuments(id),
      this.store.listRecords(id),
      this.store.listProposals(),
    ]);
    const report = computeCompliance({
      documents,
      records,
      now: this.now(),
    });
    const proposalsByDocument = new Map<string, ExtractionProposal>();
    for (const proposal of proposals) {
      if (!proposalsByDocument.has(proposal.documentId)) {
        proposalsByDocument.set(proposal.documentId, proposal);
      }
    }
    return { vendor, report, documents, proposalsByDocument, records };
  }
}