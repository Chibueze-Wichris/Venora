/**
 * Session tokens — the MVP auth seam.
 *
 * A signed, httpOnly cookie carries {email, name, company, onboarded, step}.
 * HMAC-SHA256 over WebCrypto, so the SAME pure implementation runs in the
 * edge middleware, the node server runtime, and vitest (interface-as-test-
 * surface, AGENTS.md §5). This is a demo gate by design: any valid-shaped
 * credential signs in (PLAN §9). The seam is deliberately narrow — swap
 * sign/verify for Supabase Auth later without touching middleware or pages.
 *
 * Pure module: no next/imports, no node imports. Cookie plumbing lives in
 * `session-cookie.ts` (node) and `middleware.ts` (edge).
 */

export interface SessionData {
  email: string;
  name: string | null;
  company: string | null;
  /** Has the user finished the onboarding wizard? */
  onboarded: boolean;
  /** Wizard cursor (0-based step index), persisted across refreshes. */
  step: number;
  /** Issued-at / expiry, unix seconds. */
  iat: number;
  exp: number;
}

export type NewSessionData = Omit<SessionData, 'iat' | 'exp'>;

export const SESSION_COOKIE = 'venora_session';
/** Browser-persisted flag so returning users skip the wizard on re-login. */
export const ONBOARDED_COOKIE = 'venora_onboarded';
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

const DEV_SECRET = 'venora-dev-session-secret-not-for-production';

/**
 * Resolution order: VENORA_SESSION_SECRET, then a dev fallback. Next inlines
 * `process.env.X` for server code at build time, so Vercel builds bake the
 * production value in; self-hosted `next start` reads it at runtime.
 */
export function getSessionSecret(): string {
  return process.env.VENORA_SESSION_SECRET || DEV_SECRET;
}

// ── isomorphic base64url ───────────────────────────────────────────────

export function b64urlEncodeBytes(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function b64urlDecodeToString(value: string): string {
  const padded =
    value.replace(/-/g, '+').replace(/_/g, '/') +
    '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

// ── sign / verify ──────────────────────────────────────────────────────

async function importKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

/** Sign a session into a `payload.signature` token (base64url, no padding). */
export async function signSession(
  data: NewSessionData,
  secret: string = getSessionSecret(),
  nowMs: number = Date.now(),
): Promise<string> {
  const iat = Math.floor(nowMs / 1000);
  const payload: SessionData = { ...data, iat, exp: iat + SESSION_TTL_SECONDS };
  const body = b64urlEncodeBytes(
    new TextEncoder().encode(JSON.stringify(payload)),
  );
  const signature = await crypto.subtle.sign(
    'HMAC',
    await importKey(secret),
    new TextEncoder().encode(body),
  );
  return `${body}.${b64urlEncodeBytes(new Uint8Array(signature))}`;
}

/**
 * Verify a token: signature, then shape, then expiry. Returns the session
 * or null — never throws. Middleware and every guarded page funnel through
 * this one function.
 */
export async function verifySessionToken(
  token: string | undefined | null,
  secret: string = getSessionSecret(),
  nowMs: number = Date.now(),
): Promise<SessionData | null> {
  if (!token) return null;
  const dot = token.lastIndexOf('.');
  if (dot <= 0 || dot === token.length - 1) return null;
  const body = token.slice(0, dot);
  const signature = token.slice(dot + 1);

  let provided: Uint8Array;
  try {
    provided = decodeSignature(signature);
  } catch {
    return null;
  }
  const expected = await crypto.subtle.sign(
    'HMAC',
    await importKey(secret),
    new TextEncoder().encode(body),
  );
  if (!constantTimeEqual(provided, new Uint8Array(expected))) return null;

  let payload: unknown;
  try {
    payload = JSON.parse(b64urlDecodeToString(body));
  } catch {
    return null;
  }
  if (!isSessionData(payload)) return null;
  if (payload.exp * 1000 <= nowMs) return null;
  return payload;
}

function decodeSignature(value: string): Uint8Array {
  const padded =
    value.replace(/-/g, '+').replace(/_/g, '/') +
    '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function isSessionData(value: unknown): value is SessionData {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.email === 'string' &&
    v.email.length > 0 &&
    typeof v.onboarded === 'boolean' &&
    typeof v.step === 'number' &&
    Number.isFinite(v.step) &&
    typeof v.iat === 'number' &&
    typeof v.exp === 'number'
  );
}

/** Cookie attributes shared by every writer of the session cookie. */
export function sessionCookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure,
    maxAge: SESSION_TTL_SECONDS,
  };
}

/** Demo-gate credential check: valid email shape + password ≥ 6 chars. */
export function credentialsLookValid(email: string, password: string): boolean {
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  return emailOk && password.length >= 6;
}

/** Only same-origin relative paths are accepted as post-login redirects. */
export function safeRedirectPath(next: string | null | undefined): string {
  if (!next) return '/dashboard';
  if (!next.startsWith('/') || next.startsWith('//')) return '/dashboard';
  return next;
}