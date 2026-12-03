'use server';

/**
 * Sign-in / sign-out — the MVP auth seam's write path. Demo gate by design
 * (PLAN §9): any valid-shaped credential signs in; the session cookie is
 * the only state. Swapping in Supabase Auth later means replacing these
 * two actions and the middleware's verify call — pages never see auth.
 */

import { redirect } from 'next/navigation';
import {
  credentialsLookValid,
  safeRedirectPath,
  type NewSessionData,
} from './session';
import {
  browserFlaggedOnboarded,
  clearSession,
  writeSession,
} from './session-cookie';

function str(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

/** Display name seeded from the email local part ("ada.lovelace" → "Ada Lovelace"). */
function nameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? '';
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
    .slice(0, 80);
}

export async function signInAction(formData: FormData): Promise<void> {
  const email = str(formData, 'email').toLowerCase();
  const password = str(formData, 'password');
  const next = safeRedirectPath(str(formData, 'next') || null);

  if (!credentialsLookValid(email, password)) {
    const target = new URLSearchParams({
      error: 'invalid_credentials',
      next,
    });
    redirect(`/login?${target.toString()}`);
  }

  const session: NewSessionData = {
    email,
    name: nameFromEmail(email),
    company: null,
    // Returning users (browser-flagged) skip the wizard on re-login.
    onboarded: await browserFlaggedOnboarded(),
    step: 0,
  };
  await writeSession(session);
  // Middleware routes to /onboarding when !session.onboarded.
  redirect(next);
}

export async function signOutAction(): Promise<void> {
  await clearSession();
  redirect('/');
}