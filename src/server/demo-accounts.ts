/**
 * The seeded demo workspaces, in one place.
 *
 * `auth-actions` signs into these; the top nav recognises them to render the
 * "you are viewing a demo workspace" banner (a one-click exit, per the
 * role-preview pattern in PLAN §12). Kept out of the 'use server' module so
 * plain components can read the map — server-action modules may only export
 * async functions.
 */

export const PEEK_ACCOUNTS = {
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

export type PeekRole = keyof typeof PEEK_ACCOUNTS;

const ROLE_LABELS: Record<PeekRole, string> = {
  organiser: 'Organiser',
  venue: 'Venue operator',
  concierge: 'Concierge',
};

export function roleForEmail(email: string | null | undefined): PeekRole | null {
  if (!email) return null;
  const lowered = email.toLowerCase();
  for (const [role, account] of Object.entries(PEEK_ACCOUNTS) as [
    PeekRole,
    (typeof PEEK_ACCOUNTS)[PeekRole],
  ][]) {
    if (account.email === lowered) return role;
  }
  return null;
}

export function peekRoleLabel(role: PeekRole): string {
  return ROLE_LABELS[role];
}