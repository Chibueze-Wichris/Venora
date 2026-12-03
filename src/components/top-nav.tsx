import Link from 'next/link';
import { peekRoleLabel, roleForEmail } from '@/server/demo-accounts';
import { signOutAction } from '@/server/auth-actions';
import { getApp } from '@/server/context';
import { isConcierge, operatesVenue } from '@/server/roles';
import { readSession } from '@/server/session-cookie';
import { NavLink } from './nav-link';

/**
 * Top navigation — `nav-bar-on-mesh` geometry (h-16, white canvas, hairline).
 *
 * Wayfinding rules applied (PLAN §12):
 *   · group by job-to-be-done, not by route name — "Marketplace", "My
 *     events", "Venue console", "Concierge queue";
 *   · role-aware items: console/queue appear only for roles that use them
 *     (demo mode shows everything; production gates by role);
 *   · current location always visible (NavLink active state);
 *   · utilities (identity, sign out) sit at the far right, separated from
 *     primary navigation;
 *   · logged-out visitors get persona routing: "For organisers" / "For
 *     venues" jump to the matching landing section;
 *   · demo/preview sessions get a labelled banner with a one-click exit.
 */
export async function TopNav() {
  const session = await readSession();

  if (!session) {
    return (
      <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link
            href="/"
            className="flex items-center gap-2"
            aria-label="Venora home"
          >
            <span
              aria-hidden
              className="inline-block h-3 w-3 rotate-45 rounded-[3px] bg-primary"
            />
            <span className="text-[19px] font-medium tracking-[-0.4px] text-ink">
              venora
            </span>
            <span className="t-micro-cap ml-1 hidden rounded-pill bg-primary-subdued/40 px-2 py-0.5 text-primary-deep sm:inline-block">
              manchester
            </span>
          </Link>

          <nav className="flex items-center gap-1" aria-label="Primary">
            <Link
              href="/venues"
              className="t-body-md rounded-pill px-3 py-2 text-ink-secondary transition-colors hover:bg-canvas-soft hover:text-ink"
            >
              Marketplace
            </Link>
            <Link
              href="/#organisers"
              className="t-body-md hidden rounded-pill px-3 py-2 text-ink-secondary transition-colors hover:bg-canvas-soft hover:text-ink md:inline-block"
            >
              For organisers
            </Link>
            <Link
              href="/#venues"
              className="t-body-md hidden rounded-pill px-3 py-2 text-ink-secondary transition-colors hover:bg-canvas-soft hover:text-ink md:inline-block"
            >
              For venues
            </Link>
            <Link
              href="/login"
              className="t-body-md rounded-pill px-3 py-2 text-ink-secondary transition-colors hover:bg-canvas-soft hover:text-ink"
            >
              Sign in
            </Link>
            <Link href="/login" className="btn-primary ml-2">
              Post an event
            </Link>
          </nav>
        </div>
      </header>
    );
  }

  const { store, mode } = await getApp();
  const venues = await store.listVenues();
  const canConsole = venues.some((v) =>
    operatesVenue(session.email, v.operatorEmail, mode),
  );
  const canQueue = isConcierge(session.email, mode);
  const demoRole = roleForEmail(session.email);
  const navBase = 't-body-md rounded-pill px-3 py-2 transition-colors';

  return (
    <>
      {demoRole && (
        <div className="border-b border-hairline bg-canvas-cream">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-6 py-2">
            <p className="t-caption text-ink">
              Demo workspace ·{' '}
              <span className="font-medium">{peekRoleLabel(demoRole)}</span> —
              shared sample data; your own briefs won&apos;t appear here.
            </p>
            <form action={signOutAction}>
              <button
                type="submit"
                className="t-caption text-primary underline-offset-2 hover:underline"
              >
                Sign out &amp; use your own email
              </button>
            </form>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6">
          <Link
            href="/dashboard"
            className="flex shrink-0 items-center gap-2"
            aria-label="Venora home"
          >
            <span
              aria-hidden
              className="inline-block h-3 w-3 rotate-45 rounded-[3px] bg-primary"
            />
            <span className="text-[19px] font-medium tracking-[-0.4px] text-ink">
              venora
            </span>
          </Link>

          <nav
            className="flex min-w-0 items-center gap-1 overflow-x-auto"
            aria-label="Primary"
          >
            <NavLink href="/venues" match={['/venues']} base={navBase}>
              Marketplace
            </NavLink>
            <NavLink
              href="/dashboard"
              match={['/dashboard', '/events']}
              base={navBase}
            >
              My events
            </NavLink>
            {canConsole && (
              <NavLink href="/console" match={['/console']} base={navBase}>
                Venue console
              </NavLink>
            )}
            {canQueue && (
              <NavLink href="/admin" match={['/admin']} base={navBase}>
                Concierge queue
              </NavLink>
            )}
          </nav>

          <div className="flex shrink-0 items-center gap-3">
            <Link href="/events/new" className="btn-primary">
              New event
            </Link>
            <span
              className="t-caption hidden max-w-[140px] truncate text-ink-secondary lg:inline"
              title={session.email}
            >
              {session.name ?? session.email}
            </span>
            <form action={signOutAction}>
              <button
                type="submit"
                className="t-caption rounded-pill px-3 py-2 text-ink-secondary transition-colors hover:bg-canvas-soft hover:text-ink"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
    </>
  );
}