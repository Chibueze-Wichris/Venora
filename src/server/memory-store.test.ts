import { beforeEach, describe, expect, it } from 'vitest';
import { MemoryStore } from './memory-store';

const tick = () => new Promise((r) => setTimeout(r, 2));

describe('MemoryStore — vendors', () => {
  let store: MemoryStore;
  beforeEach(() => {
    store = new MemoryStore();
  });

  it('creates, reads, updates, and trims vendors', async () => {
    const v = await store.createVendor({
      name: '  Meridian Freight Co.  ',
      contactEmail: ' ap@x.example ',
    });
    expect(v.name).toBe('Meridian Freight Co.');
    expect(v.contactEmail).toBe('ap@x.example');
    expect(v.category).toBe('general');

    const updated = await store.updateVendor(v.id, { category: 'freight', notes: null });
    expect(updated?.category).toBe('freight');

    expect(await store.getVendor(v.id)).not.toBeNull();
    expect(await store.updateVendor('missing', { name: 'x' })).toBeNull();
  });

  it('lists vendors newest-first', async () => {
    await store.createVendor({ name: 'Old Co' });
    await tick();
    await store.createVendor({ name: 'New Co' });
    const list = await store.listVendors();
    expect(list.map((v) => v.name)).toEqual(['New Co', 'Old Co']);
  });

  it('deletes a vendor and cascades documents, proposals, records', async () => {
    const v = await store.createVendor({ name: 'Doomed LLC' });
    const doc = await store.createDocument({
      vendorId: v.id, docType: 'invoice', title: 'Inv', storagePath: 'p',
      contentType: 'text/plain', sizeBytes: 1, status: 'review',
    });
    const proposal = await store.createProposal({
      documentId: doc.id, source: 'rules', fields: { totalCents: 100 },
      confidence: 0.5, notes: [],
    });
    await store.createRecord({
      vendorId: v.id, kind: 'w9', value: { ein: '12-3456789' }, documentId: doc.id,
    });

    expect(await store.deleteVendor(v.id)).toBe(true);
    expect(await store.deleteVendor(v.id)).toBe(false);
    expect(await store.getDocument(doc.id)).toBeNull();
    expect(await store.getProposal(proposal.id)).toBeNull();
    expect(await store.listRecords(v.id)).toEqual([]);
  });
});

describe('MemoryStore — documents & proposals', () => {
  let store: MemoryStore;
  let vendorId: string;
  beforeEach(async () => {
    store = new MemoryStore();
    vendorId = (await store.createVendor({ name: 'Acme' })).id;
  });

  it('filters documents by vendor and patches status', async () => {
    const other = (await store.createVendor({ name: 'Other' })).id;
    const doc = await store.createDocument({
      vendorId, docType: 'coi', title: 'COI', storagePath: 'a',
      contentType: 'text/plain', sizeBytes: 2, status: 'pending',
    });
    await store.createDocument({
      vendorId: other, docType: 'coi', title: 'Other COI', storagePath: 'b',
      contentType: 'text/plain', sizeBytes: 2, status: 'pending',
    });

    expect(await store.listDocuments(vendorId)).toHaveLength(1);
    expect(await store.listDocuments()).toHaveLength(2);

    const patched = await store.updateDocument(doc.id, { status: 'review' });
    expect(patched?.status).toBe('review');
    expect(await store.updateDocument('missing', { status: 'x' as never })).toBeNull();
  });

  it('filters proposals by document and applied state', async () => {
    const doc = await store.createDocument({
      vendorId, docType: 'w9', title: 'W9', storagePath: 'c',
      contentType: 'text/plain', sizeBytes: 1, status: 'review',
    });
    const p1 = await store.createProposal({
      documentId: doc.id, source: 'rules', fields: { ein: '12-3456789' },
      confidence: 1, notes: [],
    });
    await store.createProposal({
      documentId: doc.id, source: 'manual', fields: { ein: '12-3456789' },
      confidence: 0.9, notes: ['manually_entered'],
    });
    await store.markProposalApplied(p1.id);

    expect(await store.listProposals({ documentId: doc.id })).toHaveLength(2);
    expect(await store.listProposals({ applied: false })).toHaveLength(1);
    expect(await store.listProposals({ applied: true })).toHaveLength(1);
    expect((await store.getProposal(p1.id))?.appliedAt).not.toBeNull();
    expect(await store.markProposalApplied('missing')).toBeNull();
  });
});