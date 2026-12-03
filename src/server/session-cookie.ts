/**
 * Node-side session cookie plumbing — the only module that touches
 * `next/headers`. Pages, server actions, and the sign-in flow read and
 * write the signed session exclusively through these helpers, so cookie
 * attributes and secret resolution stay in one place.
 */

import { cookies } from 'next/headers';
import {
  ONBOARDED_COOKIE,
  SESSION_COOKIE,
  getSessionSecret,
  sessionCookieOptions,
  signSession,
  verifySessionToken,
  type NewSessionData,
  type SessionData,
} from './session';

function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

export async function readSession(): Promise<SessionData | null> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}

export async function writeSession(
  data: NewSessionData,
): Promise<SessionData> {
  const token = await signSession(data);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, sessionCookieOptions(isProduction()));
  return verifySessionToken(token) as Promise<SessionData>;
}

/** Merge a patch into the live session and re-sign it. */
export async function updateSession(
  patch: Partial<NewSessionData>,
): Promise<SessionData | null> {
  const current = await readSession();
  if (!current) return null;
  return writeSession({
    email: patch.email ?? current.email,
    name: patch.name !== undefined ? patch.name : current.name,
    company: patch.company !== undefined ? patch.company : current.company,
    onboarded: patch.onboarded ?? current.onboarded,
    step: patch.step ?? current.step,
  });
}

export async function clearSession(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, '', { ...sessionCookieOptions(isProduction()), maxAge: 0 });
}

/**
 * Browser-persisted "has onboarded" flag (no PII, not httpOnly — the
 * middleware never reads it; sign-in does). Returning users skip the wizard.
 */
export async function markOnboardedInBrowser(): Promise<void> {
  const store = await cookies();
  store.set(ONBOARDED_COOKIE, '1', {
    httpOnly: false,
    sameSite: 'lax',
    path: '/',
    secure: isProduction(),
    maxAge: 365 * 24 * 60 * 60,
  });
}

export async function browserFlaggedOnboarded(): Promise<boolean> {
  const store = await cookies();
  return store.get(ONBOARDED_COOKIE)?.value === '1';
}