/**
 * The auth seam's pure core, tested at the interface (AGENTS.md §5):
 * sign → verify round trips, every forgery path returns null, and the
 * redirect/credential guards behave. Same WebCrypto code path runs in the
 * edge middleware and the node runtime.
 */

import { describe, expect, it } from 'vitest';
import {
  b64urlDecodeToString,
  b64urlEncodeBytes,
  credentialsLookValid,
  safeRedirectPath,
  SESSION_TTL_SECONDS,
  signSession,
  verifySessionToken,
  type NewSessionData,
} from './session';

const SECRET = 'test-secret';
const DATA: NewSessionData = {
  email: 'ap@acme.example',
  name: 'Ap',
  company: 'Acme Industrial',
  onboarded: false,
  step: 1,
};

describe('session tokens', () => {
  it('round-trips a signed session', async () => {
    const token = await signSession(DATA, SECRET, 1_800_000_000_000);
    const session = await verifySessionToken(token, SECRET, 1_800_000_001_000);
    expect(session).not.toBeNull();
    expect(session!.email).toBe('ap@acme.example');
    expect(session!.company).toBe('Acme Industrial');
    expect(session!.step).toBe(1);
    expect(session!.onboarded).toBe(false);
    expect(session!.exp - session!.iat).toBe(SESSION_TTL_SECONDS);
  });

  it('rejects a tampered payload', async () => {
    const token = await signSession(DATA, SECRET);
    const [body, sig] = token.split('.');
    const forged = b64urlEncodeBytes(
      new TextEncoder().encode(
        JSON.stringify({ ...DATA, onboarded: true, step: 9 }),
      ),
    );
    expect(await verifySessionToken(`${forged}.${sig}`, SECRET)).toBeNull();
    void body;
  });

  it('rejects a token signed with another secret', async () => {
    const token = await signSession(DATA, SECRET);
    expect(await verifySessionToken(token, 'other-secret')).toBeNull();
  });

  it('rejects an expired token', async () => {
    const issued = 1_800_000_000_000;
    const token = await signSession(DATA, SECRET, issued);
    expect(
      await verifySessionToken(token, SECRET, issued + SESSION_TTL_SECONDS * 1000 + 1000),
    ).toBeNull();
  });

  it('rejects garbage, empty, and malformed tokens', async () => {
    expect(await verifySessionToken(undefined, SECRET)).toBeNull();
    expect(await verifySessionToken('', SECRET)).toBeNull();
    expect(await verifySessionToken('no-dot', SECRET)).toBeNull();
    expect(await verifySessionToken('.sig', SECRET)).toBeNull();
    expect(await verifySessionToken('body.', SECRET)).toBeNull();
    expect(await verifySessionToken('!!!!.!!!!', SECRET)).toBeNull();
  });

  it('handles unicode payloads (emails, company names)', async () => {
    const token = await signSession(
      { ...DATA, email: 'ünïcode@ëxämple.example', company: 'Ñandú & Cía LLC' },
      SECRET,
    );
    const session = await verifySessionToken(token, SECRET);
    expect(session!.email).toBe('ünïcode@ëxämple.example');
    expect(session!.company).toBe('Ñandú & Cía LLC');
  });

  it('base64url is padding-free and round-trips', () => {
    const bytes = new TextEncoder().encode('hello ✓ world');
    const encoded = b64urlEncodeBytes(bytes);
    expect(encoded).not.toContain('=');
    expect(encoded).not.toContain('+');
    expect(encoded).not.toContain('/');
    expect(b64urlDecodeToString(encoded)).toBe('hello ✓ world');
  });
});

describe('credential + redirect guards', () => {
  it('accepts valid-shaped demo credentials only', () => {
    expect(credentialsLookValid('you@company.com', 'password')).toBe(true);
    expect(credentialsLookValid(' you@company.com ', 'password')).toBe(true);
    expect(credentialsLookValid('not-an-email', 'password1')).toBe(false);
    expect(credentialsLookValid('a@b.c', 'short')).toBe(false);
    expect(credentialsLookValid('a@b.c', '')).toBe(false);
  });

  it('only allows same-origin relative redirect targets', () => {
    expect(safeRedirectPath('/review')).toBe('/review');
    expect(safeRedirectPath(null)).toBe('/dashboard');
    expect(safeRedirectPath('//evil.example')).toBe('/dashboard');
    expect(safeRedirectPath('https://evil.example')).toBe('/dashboard');
    expect(safeRedirectPath('/vendors/abc')).toBe('/vendors/abc');
  });
});