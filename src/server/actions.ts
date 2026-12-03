'use server';

/**
 * Server actions — the only write path from the browser. Thin on purpose:
 * parse FormData, delegate to DocumentService, revalidate, redirect. All
 * product behaviour lives behind the service seam. Review actions read
 * their ids from hidden inputs; field parsing is shared with the review
 * UI through `field-parse` + `field-specs`, so inputs and stored records
 * cannot drift.
 */

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { DocumentType, ExtractedFields } from '@/core/types';
import { getApp } from './context';
import { parseFieldEntries } from './field-parse';
import { ServiceError } from './service';
import { formDataToBytes } from './text';

function str(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * `redirect()` works by THROWING a NEXT_REDIRECT control signal, so no
 * success redirect may sit inside a try/catch — the signal would be
 * swallowed and Next would render its generic error page instead. Every
 * action below keeps the redirect outside the try block.
 */
function revalidateEverywhere(paths: string[]): void {
  for (const p of paths) revalidatePath(p);
  revalidatePath('/', 'layout');
}

export async function createVendorAction(form: FormData): Promise<void> {
  const { service } = await getApp();
  let vendorId: string;
  try {
    const vendor = await service.intakeVendor({
      name: str(form, 'name'),
      category: str(form, 'category') || 'general',
      contactEmail: str(form, 'contactEmail') || null,
      notes: str(form, 'notes') || null,
    });
    vendorId = vendor.id;
  } catch (error) {
    redirect(
      `/vendors/new?error=${error instanceof ServiceError ? error.code : 'create_failed'}`,
    );
  }
  revalidateEverywhere([`/vendors/${vendorId}`]);
  redirect(`/vendors/${vendorId}?created=1`);
}

export async function attachDocumentAction(form: FormData): Promise<void> {
  const vendorId = str(form, 'vendorId');
  const docTypeRaw = str(form, 'docType') || 'auto';
  const docType =
    docTypeRaw === 'auto' || docTypeRaw === 'other'
      ? docTypeRaw
      : (docTypeRaw as DocumentType);
  const title = str(form, 'title') || undefined;

  const { service } = await getApp();
  const upload = await formDataToBytes(form, 'file');
  if (!upload) redirect(`/vendors/${vendorId}?error=no_file`);

  let result: Awaited<ReturnType<typeof service.attachDocument>>;
  try {
    result = await service.attachDocument({
      vendorId,
      docType,
      title,
      filename: upload.filename,
      contentType: upload.contentType,
      bytes: upload.bytes,
    });
  } catch (error) {
    redirect(
      `/vendors/${vendorId}?error=${error instanceof ServiceError ? error.code : 'upload_failed'}`,
    );
  }
  revalidateEverywhere([`/vendors/${vendorId}`, '/review']);
  if (result.proposal) redirect(`/review#doc-${result.document.id}`);
  redirect(
    `/vendors/${vendorId}?uploaded=${result.textExtracted ? 'review' : 'pending'}`,
  );
}

/** Apply (accept=1) or reject the proposal identified by hidden inputs. */
export async function applyReviewAction(formData: FormData): Promise<void> {
  const proposalId = str(formData, 'proposalId');
  const accept = str(formData, 'accept') !== '0';

  const { service, store } = await getApp();
  const proposal = await store.getProposal(proposalId);
  const document = proposal ? await store.getDocument(proposal.documentId) : null;
  if (!proposal || !document) redirect('/review?error=missing_proposal');

  const parsed = parseFieldEntries(document.docType, formData);
  if (parsed.error) redirect(`/review?error=${parsed.error}`);

  let outcome: Awaited<ReturnType<typeof service.applyReview>>;
  try {
    outcome = await service.applyReview({
      proposalId,
      fields: (parsed.fields ?? {}) as ExtractedFields,
      accept,
    });
  } catch (error) {
    console.error('[venora] applyReviewAction failed', {
      proposalId,
      error: error instanceof Error ? `${error.name}: ${error.message}` : error,
    });
    redirect(
      `/review?error=${error instanceof ServiceError ? error.code : 'apply_failed'}`,
    );
  }
  revalidateEverywhere([
    `/vendors/${outcome.document.vendorId}`,
    '/review',
  ]);
  redirect(
    `/vendors/${outcome.document.vendorId}?reviewed=${accept ? 'applied' : 'rejected'}`,
  );
}

/** Manual fields for a document the machine could not read. */
export async function createManualProposalAction(
  formData: FormData,
): Promise<void> {
  const documentId = str(formData, 'documentId');
  const { service, store } = await getApp();
  const document = await store.getDocument(documentId);
  if (!document) redirect('/review?error=missing_document');

  const parsed = parseFieldEntries(document.docType, formData);
  if (parsed.error) redirect(`/review?error=${parsed.error}`);
  if (!parsed.fields || Object.keys(parsed.fields).length === 0) {
    redirect('/review?error=no_fields');
  }

  try {
    await service.createManualProposal(documentId, parsed.fields);
  } catch (error) {
    redirect(
      `/review?error=${error instanceof ServiceError ? error.code : 'manual_failed'}`,
    );
  }
  revalidateEverywhere([`/vendors/${document.vendorId}`, '/review']);
  redirect('/review?manual=queued');
}