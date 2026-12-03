import { peekAction } from '@/server/auth-actions';
import { SubmitButton } from './submit-button';

/**
 * One-click demo workspaces on the login screen. Three plain forms — no JS
 * required — each signing in as a seeded identity so the buyer side
 * (organiser dashboard), the operator side (venue console) and the Venora
 * team side (concierge queue) all open with live data.
 */
const PRESETS = [
  {
    role: 'organiser',
    title: 'I organise events',
    blurb:
      'Buyer side — brief events, compare quotations, accept and book. Opens Acme Robotics with a live offsite in flight.',
    cta: 'Peek as organiser',
  },
  {
    role: 'venue',
    title: 'I rent out space',
    blurb:
      'Venue side — enquiry inbox, quotations with validity, bookings. Opens Kingsloft @ Ancoats with a waiting enquiry.',
    cta: 'Peek as venue',
  },
  {
    role: 'concierge',
    title: 'Venora team',
    blurb:
      'Concierge queue — every brief, enquiry and confirmed booking across the marketplace, plus curated supply.',
    cta: 'Peek as concierge',
  },
] as const;

export function DemoSignin() {
  return (
    <section aria-label="Demo workspaces" className="flex flex-col gap-3">
      <p className="t-micro-cap uppercase text-ink-secondary">
        Or open a demo workspace — no password
      </p>
      <div className="flex flex-col gap-3">
        {PRESETS.map((preset) => (
          <form
            key={preset.role}
            action={peekAction}
            className="card flex items-center justify-between gap-4 p-4 transition-colors hover:border-hairline-input"
          >
            <input type="hidden" name="role" value={preset.role} />
            <div className="min-w-0">
              <p className="t-body-md text-ink">{preset.title}</p>
              <p className="t-caption text-ink-secondary">{preset.blurb}</p>
            </div>
            <SubmitButton
              className="btn-secondary t-button-sm shrink-0"
              pendingLabel="Opening…"
            >
              {preset.cta}
            </SubmitButton>
          </form>
        ))}
      </div>
    </section>
  );
}