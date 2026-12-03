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
  const name = str(formData, 'name');
  const company = str(formData, 'company');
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
    name: name || nameFromEmail(email),
    company: company || null,
    // Returning users (browser-flagged) skip the wizard on re-login.
    onboarded: await browserFlaggedOnboarded(),
    step: name && company ? 1 : 0,
  };
  await writeSession(session);
  // First-time sign-ins carry name+company from the sign-up form, so the
  // wizard starts at the event step; middleware routes !onboarded there.
  redirect(next);
}

export async function signOutAction(): Promise<void> {
  await clearSession();
  redirect('/');
}

/**
 * One-click demo workspaces (PLAN §11). The seeded marketplace ships a live
 * transaction story under `ada@acme.example` and operator mailboxes on every
 * venue, so peeking lands on a *populated* dashboard instead of an empty
 * shell. Sessions skip the wizard on purpose — peeking is not onboarding —
 * and the browser onboarding flag is deliberately untouched, so signing in
 * with your own email still walks the wizard.
 */
const PEEK_ACCOUNTS = {
  organiser: {
    email: 'ada@acme.example',
    name: 'Ada Lovelace',
    company: 'Acme Robotics',
    home: '/dashboard',
  },
  venue: {
    email: 'ops@kingsloft.example',
    name: 'Kingsloft Operations',
    company: 'Kingsloft @ Ancoats',
    home: '/console',
  },
  concierge: {
    email: 'concierge@venora.example',
    name: 'Venora Concierge',
    company: 'Venora',
    home: '/admin',
  },
} as const;

export async function peekAction(formData: FormData): Promise<void> {
  const role = str(formData, 'role');
  const account = PEEK_ACCOUNTS[role as keyof typeof PEEK_ACCOUNTS];
  if (!account) {
    redirect('/login?error=invalid_credentials');
  }
  await writeSession({
    email: account.email,
    name: account.name,
    company: account.company,
    onboarded: true,
    step: 3,
  });
  redirect(account.home);
}