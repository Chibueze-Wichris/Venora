import Link from 'next/link';
import { signOutAction } from '@/server/auth-actions';
import { readSession } from '@/server/session-cookie';

/**
 * Top navigation — `nav-bar-on-mesh` geometry (16×24 padding, white canvas,
 * ink text). Auth-aware: logged-out visitors get the marketing CTAs
 * (sign-in ghost + one filled "Get started" pill, Stripe's rule of one
 * filled button per band); signed-in users get the app nav + sign out.
 */
export async function TopNav() {
  const session = await readSession();

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link
          href={session ? '/dashboard' : '/'}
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
            compliance hub
          </span>
        </Link>

        {session ? (
          <nav className="flex items-center gap-1" aria-label="Primary">
            <Link
              href="/dashboard"
              className="t-body-md rounded-pill px-3 py-2 text-ink-secondary transition-colors hover:bg-canvas-soft hover:text-ink"
            >
              Dashboard
            </Link>
            <Link
              href="/review"
              className="t-body-md rounded-pill px-3 py-2 text-ink-secondary transition-colors hover:bg-canvas-soft hover:text-ink"
            >
              Review queue
            </Link>
            <Link href="/vendors/new" className="btn-primary ml-2">
              New vendor
            </Link>
            <span
              className="t-caption ml-3 hidden max-w-[160px] truncate text-ink-mute lg:inline"
              title={session.email}
            >
              {session.name ?? session.email}
            </span>
            <form action={signOutAction}>
              <button
                type="submit"
                className="t-caption rounded-pill px-3 py-2 text-ink-mute transition-colors hover:bg-canvas-soft hover:text-ink"
              >
                Sign out
              </button>
            </form>
          </nav>
        ) : (
          <nav className="flex items-center gap-1" aria-label="Primary">
            <Link
              href="/#how-it-works"
              className="t-body-md hidden rounded-pill px-3 py-2 text-ink-secondary transition-colors hover:bg-canvas-soft hover:text-ink sm:inline-block"
            >
              How it works
            </Link>
            <Link
              href="/login"
              className="t-body-md rounded-pill px-3 py-2 text-ink-secondary transition-colors hover:bg-canvas-soft hover:text-ink"
            >
              Sign in
            </Link>
            <Link href="/login" className="btn-primary ml-2">
              Get started
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}