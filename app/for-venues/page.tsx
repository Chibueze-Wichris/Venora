import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "For venues · Venora",
  description:
    "Enquiries that arrive with a date, a headcount, a layout and a budget. Quote once, itemised, and get an answer.",
};

const WHY = [
  {
    title: "Enquiries you can price",
    body: "Every enquiry carries the date, headcount, layout, catering and budget the buyer actually wrote. No “tell me more” threads, no chasing a PDF.",
  },
  {
    title: "One quote, itemised",
    body: "Enter your lines once. Venora totals them, separates VAT and shows them beside other venues in the same shape — so the buyer can see what they are comparing.",
  },
  {
    title: "A reply window that is fair",
    body: "You get 24 hours to respond before an enquiry is flagged overdue to the buyer. Fast, accurate replies win the room.",
  },
  {
    title: "Confirmation is explicit",
    body: "A booking exists when the buyer accepts your quote. You confirm the date with one press. Nothing is assumed on either side.",
  },
];

const CHECKS = [
  "A real address, phone number and named contact",
  "At least three photographs of the actual rooms",
  "Capacities recorded per layout, not a single number",
  "Day rate, hourly rate and any minimum spend, written down",
  "Cancellation terms in full, not “get in touch”",
];

export default function ForVenuesPage() {
  return (
    <div className="mx-auto max-w-shell px-4 py-14 md:px-8">
      <div className="grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="text-caption uppercase tracking-widest text-ink-muted">For venues</p>
          <h1 className="mt-3 font-display text-display text-ink">
            The enquiry is already a brief. Price it and win it.
          </h1>
          <p className="mt-4 text-body text-ink-muted">
            Venora sends you corporate demand in Leicester — weekdays, 10 to 100 guests, budget
            stated. You quote itemised; the buyer compares like for like. Commission is on confirmed
            bookings only.
          </p>

          <dl className="mt-10 grid gap-4 sm:grid-cols-2">
            {WHY.map((item) => (
              <div key={item.title} className="rounded-xl border border-line bg-surface p-5">
                <dt className="text-base font-medium text-ink">{item.title}</dt>
                <dd className="mt-2 text-sm text-ink-muted">{item.body}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-10 rounded-2xl bg-[#0A0F1C] p-8 text-[#F7F5F0]">
            <p className="text-caption uppercase tracking-widest text-[#F7F5F0]/70">
              What we check before you go live
            </p>
            <h2 className="mt-2 font-display text-2xl">
              Verification is real work. That is the point.
            </h2>
            <ul className="mt-4 space-y-2 text-sm text-[#F7F5F0]/85">
              {CHECKS.map((check) => (
                <li key={check} className="flex gap-3">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-champagne" aria-hidden="true" />
                  <span>{check}</span>
                </li>
              ))}
            </ul>
            <p className="mt-6 border-t border-[#F7F5F0]/20 pt-4 text-caption text-[#F7F5F0]/70">
              No venue appears on Venora unverified. Ops ticks each check against the evidence.
            </p>
          </div>
        </div>

        <aside className="lg:col-span-5">
          <div className="card p-6">
            <h2 className="font-display text-2xl text-ink">Listing is free</h2>
            <p className="mt-2 text-sm text-ink-muted">
              You pay commission only when a booking is confirmed. There is no listing fee, no
              subscription, and no cost for quoting.
            </p>
            <dl className="mt-5 space-y-3 border-y border-line py-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-muted">Listing</dt>
                <dd className="font-mono tabular text-ink">£0</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Per quote sent</dt>
                <dd className="font-mono tabular text-ink">£0</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Per confirmed booking</dt>
                <dd className="font-mono tabular text-ink">8% + VAT</dd>
              </div>
            </dl>
            <p className="mt-3 text-caption text-ink-muted">
              Commission is charged on the venue total of a confirmed booking. Cancellations reverse
              the line.
            </p>

            <div className="mt-6 space-y-2">
              <Link href="/login" className="btn btn-primary w-full">
                Sign in to your console
              </Link>
              <a href="mailto:venues@venora.co.uk" className="btn btn-secondary w-full">
                Ask about listing
              </a>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-champagne-edge bg-champagne-tint p-5">
            <p className="text-sm font-medium text-ink">Launching in Leicester</p>
            <p className="mt-1 text-sm text-ink-muted">
              Weekday events for 10–100 guests, LE1 and the city centre first. We add cities when the
              supply is genuinely verified there — not before.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
