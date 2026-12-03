'use server';

/**
 * Onboarding wizard actions (post-pivot: organiser setup).
 *
 * Each step persists its cursor into the signed session (so a refresh
 * never loses place), delegates real work to VenueService, and redirects
 * — always OUTSIDE try/catch, because redirect() throws the NEXT_REDIRECT
 * control signal.
 *
 * Steps: 0 profile → 1 first event brief (optional) → 2 done.
 */

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { parseMoneyToCents } from '@/core/money';
import { markOnboardedInBrowser, updateSession } from './session-cookie';
import { getApp } from './context';
import { ServiceError } from './service';

function str(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

function csvList(value: string): string[] {
  return value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 12);
}

function stepUrl(step: number, params: Record<string, string> = {}): string {
  const search = new URLSearchParams({ step: String(step), ...params });
  return `/onboarding?${search.toString()}`;
}

async function requireSessionOrLogin(): Promise<void> {
  const probe = await updateSession({});
  if (!probe) redirect('/login?next=%2Fonboarding');
}

/** Step 0 — profile: display name + company. */
export async function saveProfileAction(formData: FormData): Promise<void> {
  const name = str(formData, 'name');
  const company = str(formData, 'company');
  if (!name || !company) {
    redirect(stepUrl(0, { error: 'profile_incomplete' }));
  }
  await requireSessionOrLogin();
  await updateSession({
    name: name.slice(0, 80),
    company: company.slice(0, 120),
    step: 1,
  });
  redirect(stepUrl(1));
}

/** Step 1 — first event brief (skippable). */
export async function createFirstEventAction(
  formData: FormData,
): Promise<void> {
  const name = str(formData, 'name');
  const dateFrom = str(formData, 'dateFrom');
  const headcountRaw = str(formData, 'headcount');
  const budgetRaw = str(formData, 'budget');
  const budgetCents = budgetRaw ? parseMoneyToCents(budgetRaw) : null;
  if (budgetRaw && budgetCents === null) {
    redirect(stepUrl(1, { error: 'bad_amount' }));
  }

  await requireSessionOrLogin();
  const session = await updateSession({});
  if (!session) redirect('/login?next=%2Fonboarding');

  const { service } = await getApp();
  let errorCode: string | null = null;
  try {
    await service.createEvent({
      organiserEmail: session.email,
      company: session.company,
      name,
      description: str(formData, 'description') || null,
      dateFrom,
      dateTo: str(formData, 'dateTo') || null,
      headcount: Number(headcountRaw),
      budgetCents,
      requirements: csvList(str(formData, 'requirements')),
    });
  } catch (error) {
    errorCode = error instanceof ServiceError ? error.code : 'create_failed';
  }
  if (errorCode) {
    redirect(stepUrl(1, { error: errorCode }));
  }

  revalidatePath('/events');
  revalidatePath('/dashboard');
  await updateSession({ step: 2 });
  redirect(stepUrl(2, { note: 'event_created' }));
}

/** Skip the current optional step. */
export async function skipStepAction(formData: FormData): Promise<void> {
  const target = Number(str(formData, 'to'));
  await requireSessionOrLogin();
  const step = Number.isInteger(target) && target >= 0 && target <= 2 ? target : 2;
  await updateSession({ step });
  redirect(stepUrl(step));
}

/** Finish — flag the session (and browser) so the wizard never gates again. */
export async function finishOnboardingAction(): Promise<void> {
  await requireSessionOrLogin();
  await updateSession({ onboarded: true, step: 3 });
  await markOnboardedInBrowser();
  redirect('/dashboard');
}