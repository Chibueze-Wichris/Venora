import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line bg-surface">
      <div className="mx-auto grid max-w-shell gap-10 px-4 py-14 md:grid-cols-12 md:px-8">
        <div className="md:col-span-5">
          <div className="flex items-center gap-2">
            <span className="font-display text-2xl text-ink">Venora</span>
            <span className="mt-1 h-1.5 w-1.5 rounded-full bg-cobalt" aria-hidden="true" />
          </div>
          <p className="mt-3 max-w-sm text-sm text-ink-muted">
            Corporate event venues in Leicester, with the pricing worked out before you commit.
            Weekday events for 10–100 people.
          </p>
          <p className="mt-4 text-caption uppercase tracking-widest text-ink-muted">
            Launching in Leicester · LE1 first
          </p>
        </div>

        <FooterColumn
          title="For buyers"
          links={[
            { href: "/briefs/new", label: "Describe an event" },
            { href: "/venues", label: "Browse venues" },
            { href: "/dashboard", label: "Dashboard" },
            { href: "/how-it-works", label: "How it works" },
          ]}
        />
        <FooterColumn
          title="For venues"
          links={[
            { href: "/for-venues", label: "List your venue" },
            { href: "/console", label: "Venue OS" },
            { href: "/pricing", label: "Pricing" },
          ]}
        />
        <FooterColumn
          title="Company"
          links={[
            { href: "/trust", label: "Verification & trust" },
            { href: "/admin", label: "Ops console" },
            { href: "/states", label: "Design states" },
          ]}
        />
      </div>

      <div className="border-t border-line">
        <div className="mx-auto flex max-w-shell flex-col gap-2 px-4 py-6 text-caption text-ink-muted md:flex-row md:items-center md:justify-between md:px-8">
          <p>© {new Date().getFullYear()} Venora. Leicester, United Kingdom.</p>
          <p>
            Prices shown are venue-supplied and calculated by Venora. Availability is confirmed by
            the venue, not assumed.
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: { href: string; label: string }[];
}) {
  return (
    <div className="md:col-span-2">
      <p className="text-caption uppercase tracking-widest text-ink-muted">{title}</p>
      <ul className="mt-3 space-y-2">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="text-sm text-ink hover:text-cobalt">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
