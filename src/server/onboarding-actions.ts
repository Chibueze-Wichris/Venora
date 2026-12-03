'use server';

/**
 * Onboarding wizard actions. Each step persists its cursor into the signed
 * session (so a refresh never loses place), delegates real work to
 * DocumentService, and redirects — always OUTSIDE try/catch, because
 * redirect() throws the NEXT_REDIRECT control signal (actions.ts lesson).
 */

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { markOnboardedInBrowser, updateSession } from './session-cookie';
import { ServiceError } from './service';
import { getApp } from './context';
import { formDataToBytes } from './text';

function str(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

function stepUrl(step: number, params: Record<string, string> = {}): string {
  const search = new URLSearchParams({ step: String(step), ...params });
  return `/onboarding?${search.toString()}`;
}

async function requireSessionOrLogin(): Promise<void> {
  const probe = await updateSession({});
  if (!probe) redirect('/login?next=%2Fonboarding');
}

/** Step 1 — profile: display name + workspace company name. */
export async function saveProfileAction(formData: FormData): Promise<void> {
  const name = str(formData, 'name');
  const company = str(formData, 'company');
  if (!name || !company) {
    redirect(stepUrl(0, { error: 'profile_incomplete' }));
  }
  await requireSessionOrLogin();
  await updateSession({ name: name.slice(0, 80), company: company.slice(0, 120), step: 1 });
  redirect(stepUrl(1));
}

/** Step 2 — first vendor (skippable). */
export async function addVendorAction(formData: FormData): Promise<void> {
  const name = str(formData, 'name');
  const category = str(formData, 'category') || 'general';
  const contactEmail = str(formData, 'contactEmail') || null;
  await requireSessionOrLogin();

  if (!name) {
    redirect(stepUrl(1, { error: 'name_required' }));
  }
  const { service } = await getApp();
  let vendorId: string;
  try {
    const vendor = await service.intakeVendor({ name, category, contactEmail });
    vendorId = vendor.id;
  } catch (error) {
    redirect(
      stepUrl(1, {
        error: error instanceof ServiceError ? error.code : 'create_failed',
      }),
    );
  }
  revalidatePath('/dashboard');
  await updateSession({ step: 2 });
  redirect(stepUrl(2, { note: 'vendor_added', vendor: vendorId }));
}

/** Step 3 — first document (skippable; optional vendor choice). */
export async function attachOnboardingDocumentAction(
  formData: FormData,
): Promise<void> {
  const vendorId = str(formData, 'vendorId');
  await requireSessionOrLogin();

  const { service } = await getApp();
  const upload = await formDataToBytes(formData, 'file');
  if (!upload) redirect(stepUrl(2, { error: 'no_file' }));
  if (!vendorId) redirect(stepUrl(2, { error: 'vendor_required' }));

  let documentId: string;
  try {
    const result = await service.attachDocument({
      vendorId,
      docType: 'auto',
      filename: upload.filename,
      contentType: upload.contentType,
      bytes: upload.bytes,
    });
    documentId = result.document.id;
  } catch (error) {
    redirect(
      stepUrl(2, {
        error: error instanceof ServiceError ? error.code : 'upload_failed',
      }),
    );
  }
  revalidatePath('/dashboard');
  revalidatePath('/review');
  await updateSession({ step: 3 });
  redirect(stepUrl(3, { note: 'document_attached', document: documentId }));
}

/** Skip the current optional step. */
export async function skipStepAction(formData: FormData): Promise<void> {
  const target = Number(str(formData, 'to'));
  await requireSessionOrLogin();
  const step = Number.isInteger(target) && target >= 0 && target <= 3 ? target : 3;
  await updateSession({ step });
  redirect(stepUrl(step));
}

/** Finish — flag the session (and browser) so the wizard never gates again. */
export async function finishOnboardingAction(): Promise<void> {
  await requireSessionOrLogin();
  await updateSession({ onboarded: true, step: 4 });
  await markOnboardedInBrowser();
  redirect('/dashboard');
}