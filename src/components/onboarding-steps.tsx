import type { Vendor } from '@/core/types';
import { VENDOR_CATEGORIES } from '@/core/types';
import {
  addVendorAction,
  attachOnboardingDocumentAction,
  finishOnboardingAction,
  saveProfileAction,
  skipStepAction,
} from '@/server/onboarding-actions';
import { StatusPill } from './status-pill';
import { SubmitButton } from './submit-button';

/**
 * Onboarding wizard steps — all server components rendering plain forms
 * with server actions (progressive enhancement: no JS required). The only
 * client surface is SubmitButton's pending state. Airbnb's smoothness
 * (generous inputs, pill progress, quiet skip links) inside Stripe's
 * restraint (one filled pill, hairline cards, thin headings).
 */

const STEP_LABELS = ['Profile', 'Vendor', 'Document', 'Done'] as const;

export function ProgressRail({ step }: { step: number }) {
  return (
    <div aria-label={`Step ${step + 1} of 4`} role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={4}>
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
          <span className="label">Workspace / company name</span>
          <input
            className="input"
            name="company"
            defaultValue={company ?? ''}
            placeholder="Acme Industrial"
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

export function VendorStep() {
  return (
    <div className="flex flex-col gap-6">
      <form action={addVendorAction} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="label">Vendor name</span>
            <input
              className="input"
              name="name"
              placeholder="Acme Industrial LLC"
              required
              minLength={2}
              maxLength={120}
              autoFocus
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="label">Category</span>
            <select className="input" name="category" defaultValue="general">
              {VENDOR_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="label">Contact email (optional)</span>
            <input
              className="input"
              name="contactEmail"
              type="email"
              placeholder="ap@acme.example"
              maxLength={160}
            />
          </label>
        </div>
        <div>
          <SubmitButton pendingLabel="Adding…">Add vendor &amp; continue</SubmitButton>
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
          — you can add vendors anytime from the dashboard.
        </span>
      </form>
    </div>
  );
}

export function DocumentStep({ vendors }: { vendors: Vendor[] }) {
  if (vendors.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <p className="t-body-md text-ink-mute">
          No vendors yet — nothing to attach a document to. Skip ahead and add
          a vendor first; the upload flow lives on every vendor page.
        </p>
        <form action={skipStepAction}>
          <input type="hidden" name="to" value="3" />
          <SubmitButton pendingLabel="Skipping…">Skip to summary</SubmitButton>
        </form>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <form action={attachOnboardingDocumentAction} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          <span className="label">Vendor</span>
          <select className="input" name="vendorId" required defaultValue="">
            <option value="" disabled>
              Choose a vendor…
            </option>
            {vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="label">File</span>
          <input
            className="input pt-1.5"
            name="file"
            type="file"
            required
            accept=".pdf,.png,.jpg,.jpeg,.txt,.csv,.eml,.md,application/pdf,image/*,text/*"
          />
          <span className="t-caption text-ink-mute">
            PDFs and text are read automatically; image scans queue for manual
            entry. Type is auto-detected.
          </span>
        </label>
        <div>
          <SubmitButton pendingLabel="Extracting…">Attach &amp; continue</SubmitButton>
        </div>
      </form>
      <form action={skipStepAction} className="flex items-center gap-3">
        <input type="hidden" name="to" value="3" />
        <button
          type="submit"
          className="t-caption text-ink-mute underline-offset-2 hover:text-ink hover:underline"
        >
          Skip for now
        </button>
        <span className="t-caption text-ink-mute">
          — uploads also live on each vendor page.
        </span>
      </form>
    </div>
  );
}

export function CompleteStep({
  vendors,
  documents,
  reviewCount,
  name,
}: {
  vendors: number;
  documents: number;
  reviewCount: number;
  name: string | null;
}) {
  return (
    <div className="flex flex-col gap-6">
      <p className="t-body-md text-ink-secondary">
        {name ? `${name.split(' ')[0]}, here` : 'Here'}&rsquo;s where your
        workspace stands:
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <SummaryTile label="Vendors" value={String(vendors)} />
        <SummaryTile label="Documents" value={String(documents)} />
        <SummaryTile
          label="Awaiting review"
          value={String(reviewCount)}
          pill={reviewCount > 0 ? 'warn' : undefined}
        />
      </div>

      <div className="card-soft flex flex-col gap-3 p-5">
        <p className="t-micro-cap uppercase text-ink-mute">
          How statuses work from here
        </p>
        <ul className="flex flex-col gap-2">
          {(
            [
              ['incomplete', 'No confirmed W-9 yet.'],
              ['action_needed', 'COI missing, unreadable, or expired.'],
              ['expiring', 'COI expires within 30 days.'],
              ['good', 'W-9 confirmed, COI valid beyond 30 days.'],
            ] as const
          ).map(([status, text]) => (
            <li key={status} className="flex items-center gap-3">
              <StatusPill status={status} />
              <span className="t-caption text-ink-secondary">{text}</span>
            </li>
          ))}
        </ul>
        <p className="t-caption text-ink-mute">
          Statuses are computed from confirmed records — and only a human apply
          in the review queue ever changes them.
        </p>
      </div>

      <form action={finishOnboardingAction}>
        <SubmitButton className="btn-primary w-full sm:w-auto" pendingLabel="Finishing…">
          {reviewCount > 0
            ? `Finish & open dashboard (${reviewCount} to review)`
            : 'Finish & open dashboard'}
        </SubmitButton>
      </form>
    </div>
  );
}

function SummaryTile({
  label,
  value,
  pill,
}: {
  label: string;
  value: string;
  pill?: 'warn';
}) {
  return (
    <div className="card flex flex-col gap-1 p-4">
      <span className="t-display-md tnum text-ink">{value}</span>
      <span className="t-caption text-ink-mute">
        {label}
        {pill === 'warn' && Number(value) > 0 && (
          <span className="pill-warn ml-2">action</span>
        )}
      </span>
    </div>
  );
}