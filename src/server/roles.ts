/**
 * Role helpers for the demo-auth MVP (PLAN §11).
 *
 * There is no user table: the session email IS the identity.
 *   organiser  → anyone signed in; owns event briefs by session email
 *   venue ops  → session email matches a venue's `operatorEmail`
 *   concierge  → listed in VENORA_CONCIERGE_EMAILS, or — in demo (memory)
 *                mode — anyone signed in, so the console and queue are
 *                explorable without configuring identities.
 *
 * Real RBAC (Supabase Auth + row-level checks) is post-MVP; until then
 * every gate funnels through these two predicates.
 */

export function conciergeEmails(): string[] {
  return (process.env.VENORA_CONCIERGE_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isConcierge(
  email: string | null | undefined,
  mode: 'memory' | 'supabase',
): boolean {
  if (!email) return false;
  if (conciergeEmails().includes(email.toLowerCase())) return true;
  // Demo mode: the marketplace is explorable end-to-end by anyone signed in.
  return mode === 'memory';
}

export function operatesVenue(
  email: string | null | undefined,
  operatorEmail: string | null,
  mode: 'memory' | 'supabase',
): boolean {
  if (!email) return false;
  if (operatorEmail && operatorEmail.toLowerCase() === email.toLowerCase()) {
    return true;
  }
  return isConcierge(email, mode);
}