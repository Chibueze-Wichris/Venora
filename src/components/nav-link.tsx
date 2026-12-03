'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/**
 * Navigation link with an explicit current-location state (`aria-current` +
 * filled pill). Wayfinding research (PLAN §12) is blunt about this: users
 * must always see where they are, so every nav item carries its active
 * styling instead of relying on hover alone.
 */
export function NavLink({
  href,
  match = [],
  base,
  children,
}: {
  href: string;
  /** Extra pathname prefixes that count as "here" (e.g. /events/* for a /dashboard item). */
  match?: string[];
  base: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const active =
    pathname === href || match.some((prefix) => pathname.startsWith(prefix));

  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`${base} ${
        active
          ? 'bg-canvas-soft text-ink'
          : 'text-ink-secondary hover:bg-canvas-soft hover:text-ink'
      }`}
    >
      {children}
    </Link>
  );
}