"use client";

/**
 * Where the dev identity switcher is allowed to exist.
 *
 * The API refuses dev auth whenever `VERCEL` is set, so a leaked switcher could
 * not actually authenticate anyone there. That is still not good enough: a
 * public site offering one-click "sign in as Venora ops" is an invitation to try,
 * and it advertises an internal debugging surface to every visitor.
 *
 * Three independent conditions must all hold, so a single misconfigured
 * environment variable cannot expose it:
 *
 *   1. Supabase is not configured (if it is, real auth is available);
 *   2. there is no build-time marker that this is a deployment;
 *   3. the browser is looking at a loopback host.
 *
 * The hostname check is the one that matters: it cannot be satisfied by a
 * deployed URL, however the build was configured.
 */

const DEPLOY_MARKERS = [
  process.env.NEXT_PUBLIC_VENORA_DEPLOYED,
  process.env.NEXT_PUBLIC_VERCEL_ENV,
  process.env.NEXT_PUBLIC_VERCEL_URL,
  process.env.VERCEL_ENV,
  process.env.VERCEL_URL,
];

export function devIdentityAllowed(): boolean {
  // Inlined at build time by next.config.mjs. On a deployment this is the
  // literal "1", so bundlers drop the rest of this function — the switcher is
  // not merely hidden, there is no code path to it in the shipped bundle.
  if (process.env.NEXT_PUBLIC_VENORA_DEPLOYED === "1") return false;

  if (DEPLOY_MARKERS.some((marker) => Boolean(marker))) return false;
  if (process.env.NEXT_PUBLIC_VENORA_AUTH_MODE === "prod") return false;

  // A production build never shows it, even on localhost.
  if (process.env.NODE_ENV === "production") return false;

  return isLocalHostname() && !supabaseConfigured();
}

function supabaseConfigured(): boolean {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  return Boolean(url && key && url.startsWith("http"));
}

function isLocalHostname(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0" || host === "[::1]";
}
