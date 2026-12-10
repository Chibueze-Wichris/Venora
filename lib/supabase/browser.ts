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

/**
 * Read a public env var, treating a blank value as absent.
 *
 * `.env.example` ships these keys with empty values, and Next inlines them as
 * the empty string — which is truthy. Without this, a missing Supabase setup
 * looks configured and the login page offers a form that cannot work.
 */
export function supabaseEnv(): { url: string; key: string } | null {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  if (!url || !key || !url.startsWith("http")) return null;
  return { url, key };
}

export function supabaseBrowser() {
  const env = supabaseEnv();
  if (!env) return null;
  if (!cached) cached = createBrowserClient(env.url, env.key);
  return cached;
}

export const authConfigured = Boolean(supabaseEnv());
