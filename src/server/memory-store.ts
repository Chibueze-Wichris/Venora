/**
 * VenoraStore adapter — in-memory with optional JSON-file persistence.
 *
 * DEEPENING.md category 2 (local-substitutable): this is the dev/test
 * substitute for Supabase. It powers the sandbox live preview and every
 * service test. All logic lives behind the port; swapping to
 * SupabaseStore changes nothing above it.
 */

import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import type {
  ComplianceRecord,
  ExtractionProposal,
  NewDocument,
  NewProposal,
  NewRecord,
  NewVendor,
  Vendor,
  VendorDocument,
} from '@/core/types';
import type {
  DocumentPatch,
  ProposalFilter,
  VendorPatch,
  VenoraStore,
} from './ports';

interface Snapshot {
  vendors: Vendor[];
  documents: VendorDocument[];
  proposals: ExtractionProposal[];
  records: ComplianceRecord[];
}

export interface MemoryStoreOptions {
  /** JSON file to persist to. Omit/null for a purely ephemeral store. */
  persistPath?: string | null;
}

function byNewest<T extends { uploadedAt?: string; createdAt?: string; confirmedAt?: string }>(
  list: T[],
  key: 'uploadedAt' | 'createdAt' | 'confirmedAt',
): T[] {
  return [...list].sort((a, b) => {
    const av = a[key] ?? '';
    const bv = b[key] ?? '';
    if (av === bv) return 0;
    return av < bv ? 1 : -1;
  });
}

export class MemoryStore implements VenoraStore {
  private vendors = new Map<string, Vendor>();
  private documents = new Map<string, VendorDocument>();
  private proposals = new Map<string, ExtractionProposal>();
  private records = new Map<string, ComplianceRecord>();
  private persistPath: string | null;

  constructor(options: MemoryStoreOptions = {}) {
    this.persistPath = options.persistPath ?? null;
    this.load();
  }

  // ── persistence ──────────────────────────────────────────────────────

  private load(): void {
    if (!this.persistPath || !existsSync(this.persistPath)) return;
    try {
      const raw = JSON.parse(readFileSync(this.persistPath, 'utf8')) as Snapshot;
      for (const v of raw.vendors ?? []) this.vendors.set(v.id, v);
      for (const d of raw.documents ?? []) this.documents.set(d.id, d);
      for (const p of raw.proposals ?? []) this.proposals.set(p.id, p);
      for (const r of raw.records ?? []) this.records.set(r.id, r);
    } catch {
      // Corrupt local dev data: start clean rather than crash the app.
    }
  }

  private save(): void {
    if (!this.persistPath) return;
    const snapshot: Snapshot = {
      vendors: [...this.vendors.values()],
      documents: [...this.documents.values()],
      proposals: [...this.proposals.values()],
      records: [...this.records.values()],
    };
    mkdirSync(dirname(this.persistPath), { recursive: true });
    writeFileSync(this.persistPath, JSON.stringify(snapshot, null, 2));
  }

  /** Wipe all state (tests). */
  reset(): void {
    this.vendors.clear();
    this.documents.clear();
    this.proposals.clear();
    this.records.clear();
  }

  // ── vendors ──────────────────────────────────────────────────────────

  async listVendors(): Promise<Vendor[]> {
    return byNewest([...this.vendors.values()], 'createdAt');
  }

  async getVendor(id: string): Promise<Vendor | null> {
    return this.vendors.get(id) ?? null;
  }

  async createVendor(input: NewVendor): Promise<Vendor> {
    const now = new Date().toISOString();
    const vendor: Vendor = {
      id: randomUUID(),
      name: input.name.trim(),
      category: input.category?.trim() || 'general',
      contactEmail: input.contactEmail?.trim() || null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
    };
    this.vendors.set(vendor.id, vendor);
    this.save();
    return vendor;
  }

  async updateVendor(id: string, patch: VendorPatch): Promise<Vendor | null> {
    const vendor = this.vendors.get(id);
    if (!vendor) return null;
    const next: Vendor = {
      ...vendor,
      name: patch.name !== undefined ? patch.name.trim() : vendor.name,
      category:
        patch.category !== undefined
          ? patch.category.trim() || vendor.category
          : vendor.category,
      contactEmail:
        patch.contactEmail !== undefined
          ? patch.contactEmail?.trim() || null
          : vendor.contactEmail,
      notes:
        patch.notes !== undefined ? patch.notes?.trim() || null : vendor.notes,
      updatedAt: new Date().toISOString(),
    };
    this.vendors.set(id, next);
    this.save();
    return next;
  }

  async deleteVendor(id: string): Promise<boolean> {
    if (!this.vendors.has(id)) return false;
    this.vendors.delete(id);
    for (const [docId, doc] of this.documents) {
      if (doc.vendorId === id) {
        this.documents.delete(docId);
        for (const [pId, p] of this.proposals) {
          if (p.documentId === docId) this.proposals.delete(pId);
        }
      }
    }
    for (const [rId, r] of this.records) {
      if (r.vendorId === id) this.records.delete(rId);
    }
    this.save();
    return true;
  }

  // ── documents ────────────────────────────────────────────────────────

  async listDocuments(vendorId?: string): Promise<VendorDocument[]> {
    const all = [...this.documents.values()].filter(
      (d) => !vendorId || d.vendorId === vendorId,
    );
    return byNewest(all, 'uploadedAt');
  }

  async getDocument(id: string): Promise<VendorDocument | null> {
    return this.documents.get(id) ?? null;
  }

  async createDocument(input: NewDocument): Promise<VendorDocument> {
    const now = new Date().toISOString();
    const doc: VendorDocument = {
      id: randomUUID(),
      ...input,
      uploadedAt: now,
      updatedAt: now,
    };
    this.documents.set(doc.id, doc);
    this.save();
    return doc;
  }

  async updateDocument(
    id: string,
    patch: DocumentPatch,
  ): Promise<VendorDocument | null> {
    const doc = this.documents.get(id);
    if (!doc) return null;
    const next: VendorDocument = {
      ...doc,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.documents.set(id, next);
    this.save();
    return next;
  }

  // ── proposals ────────────────────────────────────────────────────────

  async listProposals(filter?: ProposalFilter): Promise<ExtractionProposal[]> {
    let all = [...this.proposals.values()];
    if (filter?.documentId) {
      all = all.filter((p) => p.documentId === filter.documentId);
    }
    if (filter?.applied === true) all = all.filter((p) => p.appliedAt !== null);
    if (filter?.applied === false) all = all.filter((p) => p.appliedAt === null);
    return byNewest(all, 'createdAt');
  }

  async getProposal(id: string): Promise<ExtractionProposal | null> {
    return this.proposals.get(id) ?? null;
  }

  async createProposal(input: NewProposal): Promise<ExtractionProposal> {
    const proposal: ExtractionProposal = {
      id: randomUUID(),
      ...input,
      createdAt: new Date().toISOString(),
      appliedAt: null,
    };
    this.proposals.set(proposal.id, proposal);
    this.save();
    return proposal;
  }

  async markProposalApplied(
    id: string,
  ): Promise<ExtractionProposal | null> {
    const proposal = this.proposals.get(id);
    if (!proposal) return null;
    const next = { ...proposal, appliedAt: new Date().toISOString() };
    this.proposals.set(id, next);
    this.save();
    return next;
  }

  // ── records ──────────────────────────────────────────────────────────

  async listRecords(vendorId?: string): Promise<ComplianceRecord[]> {
    return [...this.records.values()]
      .filter((r) => !vendorId || r.vendorId === vendorId)
      .sort((a, b) => (a.confirmedAt < b.confirmedAt ? 1 : -1));
  }

  async createRecord(input: NewRecord): Promise<ComplianceRecord> {
    const record: ComplianceRecord = {
      id: randomUUID(),
      ...input,
      confirmedAt: new Date().toISOString(),
    };
    this.records.set(record.id, record);
    this.save();
    return record;
  }
}