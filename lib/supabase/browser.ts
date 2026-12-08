"use client";

import { createBrowserClient } from "@supabase/ssr";

/**
 * Supabase browser client.
 *
 * Only used for authentication: sign-up, sign-in, session refresh. Data reads
 * and writes all go through the Venora API, which verifies the Supabase JWT
 * itself — the browser never queries Postgres directly.
 *
 * Returns null when the project is not configured, which is the normal state
 * in dev-auth mode and in a preview deploy without secrets. Callers fall back
 * to the dev identity rather than crashing.
 */
let cached: ReturnType<typeof createBrowserClient> | null = null;

export function supabaseBrowser() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  if (!cached) cached = createBrowserClient(url, key);
  return cached;
}

export const authConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);
