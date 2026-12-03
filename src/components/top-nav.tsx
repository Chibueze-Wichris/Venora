import Link from 'next/link';

/**
 * Top navigation — `nav-bar-on-mesh` geometry (16×24 padding, white canvas,
 * ink text). Static shell for now; the review-count badge lands with the UI
 * phase once the store port exists.
 */
export function TopNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2" aria-label="Venora home">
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
        <nav className="flex items-center gap-1" aria-label="Primary">
          <Link
            href="/"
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
        </nav>
      </div>
    </header>
  );
}