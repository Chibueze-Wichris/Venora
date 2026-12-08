"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { useSession } from "@/components/session-provider";

const NAV = [
  { href: "/briefs/new", label: "New brief" },
  { href: "/venues", label: "Venues" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/for-venues", label: "For venues" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { session, loading } = useSession();
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const stored = window.localStorage.getItem("venora:theme");
    const initial = stored ? stored === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    setDark(initial);
    document.documentElement.classList.toggle("dark", initial);
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    window.localStorage.setItem("venora:theme", next ? "dark" : "light");
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-shell items-center justify-between gap-4 px-4 md:px-8">
        <Link href="/" className="flex items-center gap-2" aria-label="Venora home">
          <span className="font-display text-2xl leading-none text-ink">Venora</span>
          <span className="mt-1 h-1.5 w-1.5 rounded-full bg-cobalt" aria-hidden="true" />
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-md px-3 py-2 text-sm transition-colors ${
                  active ? "text-ink" : "text-ink-muted hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="btn btn-ghost h-11 w-11 p-0"
            aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
            aria-pressed={dark}
          >
            <SunMoon dark={dark} />
          </button>

          {loading ? (
            <span className="hidden h-9 w-28 rounded-md bg-surface-raised md:block" aria-hidden="true" />
          ) : session ? (
            <div className="hidden items-center gap-2 md:flex">
              <Link href={homeFor(session.role)} className="btn btn-secondary">
                {session.role === "venue_manager"
                  ? "Venue inbox"
                  : session.role === "admin"
                    ? "Ops console"
                    : "Dashboard"}
              </Link>
            </div>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Link href="/login" className="btn btn-ghost">
                Sign in
              </Link>
              <Link href="/onboarding" className="btn btn-primary">
                Get started
              </Link>
            </div>
          )}

          <button
            type="button"
            className="btn btn-ghost h-11 w-11 p-0 md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label="Menu"
            onClick={() => setOpen((value) => !value)}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
              {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {open ? (
        <div id="mobile-nav" className="border-t border-line bg-canvas px-4 pb-4 md:hidden">
          <nav className="flex flex-col py-2" aria-label="Mobile">
            {NAV.map((item) => (
              <Link key={item.href} href={item.href} className="rounded-md px-2 py-3 text-sm text-ink">
                {item.label}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-line pt-3">
              {session ? (
                <Link href={homeFor(session.role)} className="btn btn-secondary">
                  {session.role === "venue_manager" ? "Venue inbox" : "Dashboard"}
                </Link>
              ) : (
                <>
                  <Link href="/login" className="btn btn-secondary">
                    Sign in
                  </Link>
                  <Link href="/onboarding" className="btn btn-primary">
                    Get started
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}

export function homeFor(role: string | undefined): string {
  if (role === "venue_manager") return "/console";
  if (role === "admin") return "/admin";
  return "/dashboard";
}

function SunMoon({ dark }: { dark: boolean }) {
  return dark ? (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z" />
    </svg>
  );
}
