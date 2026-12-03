/**
 * VenoraStore adapter — Supabase Postgres (production).
 *
 * Thin on purpose: row ⇄ domain mapping and nothing else. All product logic
 * lives in core + DocumentService, so this adapter cannot drift from the
 * MemoryStore's semantics (DEEPENING.md: the deep module owns the logic,
 * the transport is injected).
 *
 * Auth: a single server-side secret key. RLS is enabled with zero policies
 * (supabase/migrations), so only this key — which never reaches the browser
 * — can read or write.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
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

export function createSupabaseClient(url: string, secretKey: string): SupabaseClient {
  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// ── row shapes (snake_case, mirror supabase/migrations) ────────────────

interface VendorRow {
  id: string;
  name: string;
  category: string;
  contact_email: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface DocumentRow {
  id: string;
  vendor_id: string;
  doc_type: VendorDocument['docType'];
  title: string;
  storage_path: string;
  content_type: string;
  size_bytes: number;
  status: VendorDocument['status'];
  uploaded_at: string;
  updated_at: string;
}

interface ProposalRow {
  id: string;
  document_id: string;
  source: ExtractionProposal['source'];
  fields: ExtractionProposal['fields'];
  confidence: number | string;
  notes: string[];
  created_at: string;
  applied_at: string | null;
}

interface RecordRow {
  id: string;
  vendor_id: string;
  kind: ComplianceRecord['kind'];
  value: ComplianceRecord['value'];
  document_id: string | null;
  confirmed_at: string;
}

// ── mappers ────────────────────────────────────────────────────────────

const vendorFromRow = (r: VendorRow): Vendor => ({
  id: r.id,
  name: r.name,
  category: r.category,
  contactEmail: r.contact_email,
  notes: r.notes,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const documentFromRow = (r: DocumentRow): VendorDocument => ({
  id: r.id,
  vendorId: r.vendor_id,
  docType: r.doc_type,
  title: r.title,
  storagePath: r.storage_path,
  contentType: r.content_type,
  sizeBytes: Number(r.size_bytes),
  status: r.status,
  uploadedAt: r.uploaded_at,
  updatedAt: r.updated_at,
});

const proposalFromRow = (r: ProposalRow): ExtractionProposal => ({
  id: r.id,
  documentId: r.document_id,
  source: r.source,
  fields: r.fields ?? {},
  confidence: Number(r.confidence ?? 0),
  notes: Array.isArray(r.notes) ? r.notes : [],
  createdAt: r.created_at,
  appliedAt: r.applied_at,
});

const recordFromRow = (r: RecordRow): ComplianceRecord => ({
  id: r.id,
  vendorId: r.vendor_id,
  kind: r.kind,
  value: r.value ?? {},
  documentId: r.document_id,
  confirmedAt: r.confirmed_at,
});

// ── adapter ────────────────────────────────────────────────────────────

export class SupabaseStore implements VenoraStore {
  readonly client: SupabaseClient;

  constructor(options: { client: SupabaseClient }) {
    this.client = options.client;
  }

  // vendors

  async listVendors(): Promise<Vendor[]> {
    const { data, error } = await this.client
      .from('vendors')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(`supabase_list_vendors: ${error.message}`);
    return (data as VendorRow[]).map(vendorFromRow);
  }

  async getVendor(id: string): Promise<Vendor | null> {
    const { data, error } = await this.client
      .from('vendors')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(`supabase_get_vendor: ${error.message}`);
    return data ? vendorFromRow(data as VendorRow) : null;
  }

  async createVendor(input: NewVendor): Promise<Vendor> {
    const { data, error } = await this.client
      .from('vendors')
      .insert({
        name: input.name.trim(),
        category: input.category?.trim() || 'general',
        contact_email: input.contactEmail?.trim() || null,
        notes: input.notes?.trim() || null,
      })
      .select('*')
      .single();
    if (error) throw new Error(`supabase_create_vendor: ${error.message}`);
    return vendorFromRow(data as VendorRow);
  }

  async updateVendor(id: string, patch: VendorPatch): Promise<Vendor | null> {
    const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.name !== undefined) update.name = patch.name.trim();
    if (patch.category !== undefined) update.category = patch.category.trim() || 'general';
    if (patch.contactEmail !== undefined) update.contact_email = patch.contactEmail?.trim() || null;
    if (patch.notes !== undefined) update.notes = patch.notes?.trim() || null;
    const { data, error } = await this.client
      .from('vendors')
      .update(update)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(`supabase_update_vendor: ${error.message}`);
    return data ? vendorFromRow(data as VendorRow) : null;
  }

  async deleteVendor(id: string): Promise<boolean> {
    // FK cascades remove documents → proposals and records (migrations).
    const { data, error } = await this.client
      .from('vendors')
      .delete({ count: 'exact' })
      .eq('id', id)
      .select('id');
    if (error) throw new Error(`supabase_delete_vendor: ${error.message}`);
    return Array.isArray(data) ? data.length > 0 : false;
  }

  // documents

  async listDocuments(vendorId?: string): Promise<VendorDocument[]> {
    let query = this.client
      .from('vendor_documents')
      .select('*')
      .order('uploaded_at', { ascending: false });
    if (vendorId) query = query.eq('vendor_id', vendorId);
    const { data, error } = await query;
    if (error) throw new Error(`supabase_list_documents: ${error.message}`);
    return (data as DocumentRow[]).map(documentFromRow);
  }

  async getDocument(id: string): Promise<VendorDocument | null> {
    const { data, error } = await this.client
      .from('vendor_documents')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(`supabase_get_document: ${error.message}`);
    return data ? documentFromRow(data as DocumentRow) : null;
  }

  async createDocument(input: NewDocument): Promise<VendorDocument> {
    const { data, error } = await this.client
      .from('vendor_documents')
      .insert({
        vendor_id: input.vendorId,
        doc_type: input.docType,
        title: input.title,
        storage_path: input.storagePath,
        content_type: input.contentType,
        size_bytes: input.sizeBytes,
        status: input.status,
      })
      .select('*')
      .single();
    if (error) throw new Error(`supabase_create_document: ${error.message}`);
    return documentFromRow(data as DocumentRow);
  }

  async updateDocument(
    id: string,
    patch: DocumentPatch,
  ): Promise<VendorDocument | null> {
    const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.status !== undefined) update.status = patch.status;
    if (patch.docType !== undefined) update.doc_type = patch.docType;
    if (patch.title !== undefined) update.title = patch.title;
    const { data, error } = await this.client
      .from('vendor_documents')
      .update(update)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(`supabase_update_document: ${error.message}`);
    return data ? documentFromRow(data as DocumentRow) : null;
  }

  // proposals

  async listProposals(filter?: ProposalFilter): Promise<ExtractionProposal[]> {
    let query = this.client
      .from('extraction_proposals')
      .select('*')
      .order('created_at', { ascending: false });
    if (filter?.documentId) query = query.eq('document_id', filter.documentId);
    if (filter?.applied === true) query = query.not('applied_at', 'is', null);
    if (filter?.applied === false) query = query.is('applied_at', null);
    const { data, error } = await query;
    if (error) throw new Error(`supabase_list_proposals: ${error.message}`);
    return (data as ProposalRow[]).map(proposalFromRow);
  }

  async getProposal(id: string): Promise<ExtractionProposal | null> {
    const { data, error } = await this.client
      .from('extraction_proposals')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(`supabase_get_proposal: ${error.message}`);
    return data ? proposalFromRow(data as ProposalRow) : null;
  }

  async createProposal(input: NewProposal): Promise<ExtractionProposal> {
    const { data, error } = await this.client
      .from('extraction_proposals')
      .insert({
        document_id: input.documentId,
        source: input.source,
        fields: input.fields,
        confidence: input.confidence,
        notes: input.notes,
      })
      .select('*')
      .single();
    if (error) throw new Error(`supabase_create_proposal: ${error.message}`);
    return proposalFromRow(data as ProposalRow);
  }

  async markProposalApplied(id: string): Promise<ExtractionProposal | null> {
    const { data, error } = await this.client
      .from('extraction_proposals')
      .update({ applied_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(`supabase_mark_proposal_applied: ${error.message}`);
    return data ? proposalFromRow(data as ProposalRow) : null;
  }

  // records

  async listRecords(vendorId?: string): Promise<ComplianceRecord[]> {
    let query = this.client
      .from('compliance_records')
      .select('*')
      .order('confirmed_at', { ascending: false });
    if (vendorId) query = query.eq('vendor_id', vendorId);
    const { data, error } = await query;
    if (error) throw new Error(`supabase_list_records: ${error.message}`);
    return (data as RecordRow[]).map(recordFromRow);
  }

  async createRecord(input: NewRecord): Promise<ComplianceRecord> {
    const { data, error } = await this.client
      .from('compliance_records')
      .insert({
        vendor_id: input.vendorId,
        kind: input.kind,
        value: input.value,
        document_id: input.documentId,
      })
      .select('*')
      .single();
    if (error) throw new Error(`supabase_create_record: ${error.message}`);
    return recordFromRow(data as RecordRow);
  }
}

export type { VendorRow, DocumentRow, ProposalRow, RecordRow };