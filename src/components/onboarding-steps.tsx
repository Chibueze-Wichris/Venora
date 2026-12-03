import Link from 'next/link';
import {
  createFirstEventAction,
  finishOnboardingAction,
  saveProfileAction,
  skipStepAction,
} from '@/server/onboarding-actions';
import { SubmitButton } from './submit-button';

/**
 * Onboarding wizard steps — all server components rendering plain forms
 * with server actions (progressive enhancement: no JS required). The only
 * client surface is SubmitButton's pending state.
 *
 * Steps: 0 profile → 1 first event brief (optional) → 2 done.
 */

const STEP_LABELS = ['Profile', 'Event', 'Done'] as const;

export function ProgressRail({ step }: { step: number }) {
  return (
    <div
      aria-label={`Step ${step + 1} of 3`}
      role="progressbar"
      aria-valuenow={step + 1}
      aria-valuemin={1}
      aria-valuemax={3}
    >
      <div className="flex gap-2">
        {STEP_LABELS.map((label, i) => (
          <span
            key={label}
            className={
              i <= step
                ? 'h-1.5 flex-1 rounded-pill bg-primary'
                : 'h-1.5 flex-1 rounded-pill bg-mute-line'
            }
          />
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        {STEP_LABELS.map((label, i) => (
          <span
            key={label}
            className={`t-micro-cap flex-1 text-center ${
              i === step ? 'text-ink' : 'text-ink-mute'
            }`}
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function ProfileStep({
  name,
  company,
}: {
  name: string | null;
  company: string | null;
}) {
  return (
    <form action={saveProfileAction} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="label">Your name</span>
          <input
            className="input"
            name="name"
            defaultValue={name ?? ''}
            placeholder="Ada Lovelace"
            required
            maxLength={80}
            autoFocus
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="label">Company</span>
          <input
            className="input"
            name="company"
            defaultValue={company ?? ''}
            placeholder="Acme Robotics"
            required
            maxLength={120}
          />
        </label>
      </div>
      <div>
        <SubmitButton pendingLabel="Saving…">Continue</SubmitButton>
      </div>
    </form>
  );
}

export function EventStep() {
  return (
    <div className="flex flex-col gap-6">
      <form action={createFirstEventAction} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          <span className="label">Event name</span>
          <input
            className="input"
            name="name"
            placeholder="Q1 leadership offsite"
            required
            minLength={2}
            maxLength={120}
            autoFocus
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="label">First date</span>
            <input className="input" name="dateFrom" type="date" required />
          </label>
          <label className="flex flex-col gap-1">
            <span className="label">Last date (optional)</span>
            <input className="input" name="dateTo" type="date" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="label">Headcount</span>
            <input
              className="input tnum"
              name="headcount"
              type="number"
              min={1}
              max={5000}
              required
              placeholder="45"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="label">Budget (optional, £)</span>
            <input
              className="input tnum"
              name="budget"
              placeholder="6,000"
              maxLength={20}
            />
          </label>
        </div>
        <label className="flex flex-col gap-1">
          <span className="label">Requirements (comma-separated, optional)</span>
          <input
            className="input"
            name="requirements"
            placeholder="hybrid AV, dinner option, accessible venue"
            maxLength={240}
          />
        </label>
        <div>
          <SubmitButton pendingLabel="Creating…">
            Create brief &amp; continue
          </SubmitButton>
        </div>
      </form>
      <form action={skipStepAction} className="flex items-center gap-3">
        <input type="hidden" name="to" value="2" />
        <button
          type="submit"
          className="t-caption text-ink-mute underline-offset-2 hover:text-ink hover:underline"
        >
          Skip for now
        </button>
        <span className="t-caption text-ink-mute">
          — browse venues first; you can brief later.
        </span>
      </form>
    </div>
  );
}

export function CompleteStep({
  events,
  venues,
  name,
}: {
  events: number;
  venues: number;
  name: string | null;
}) {
  return (
    <div className="flex flex-col gap-6">
      <p className="t-body-md text-ink-secondary">
        {name ? `${name.split(' ')[0]}, here` : 'Here'}&rsquo;s where your
        sourcing stands:
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <SummaryTile label="Event briefs" value={String(events)} />
        <SummaryTile label="Live venues in Manchester" value={String(venues)} />
      </div>

      <div className="card-soft flex flex-col gap-3 p-5">
        <p className="t-micro-cap uppercase text-ink-secondary">
          How the ladder works from here
        </p>
        <ul className="flex flex-col gap-2">
          {(
            [
              ['Sent', 'Your brief is with a venue. Our concierge team chases slow responders.'],
              ['Quoted', 'A real price with inclusions and a validity window.'],
              ['Booked', 'You accepted one quote — the booking is confirmed, the rest politely declined.'],
            ] as const
          ).map(([stage, text]) => (
            <li key={stage} className="flex items-center gap-3">
              <span className="pill-indigo w-20 justify-center">{stage}</span>
              <span className="t-caption text-ink-secondary">{text}</span>
            </li>
          ))}
        </ul>
        <p className="t-caption text-ink-secondary">
          Expired quotations can never be accepted — validity is computed the
          moment you look, not when the date passes.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <form action={finishOnboardingAction}>
          <SubmitButton
            className="btn-primary"
            pendingLabel="Finishing…"
          >
            {events > 0
              ? 'Finish & open dashboard'
              : 'Finish & browse venues'}
          </SubmitButton>
        </form>
        {events === 0 && (
          <Link href="/venues" className="btn-secondary">
            Browse venues first
          </Link>
        )}
      </div>
    </div>
  );
}

function SummaryTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="card flex flex-col gap-1 p-4">
      <span className="t-display-md tnum text-ink">{value}</span>
      <span className="t-caption text-ink-secondary">{label}</span>
    </div>
  );
}