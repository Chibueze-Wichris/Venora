import type { Metadata } from 'next';
import Link from 'next/link';
import { QueryBanner } from '@/components/query-banner';
import { SubmitButton } from '@/components/submit-button';
import { createEventAction } from '@/server/venue-actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'New event',
};

type Search = { [key: string]: string | string[] | undefined };

export default async function NewEventPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const query = await searchParams;

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-12">
      <Link href="/events" className="t-caption text-ink-secondary hover:text-ink">
        ← Events
      </Link>
      <header className="mt-4">
        <h1 className="t-display-lg text-ink">Brief your event</h1>
        <p className="t-body-md mt-2 text-ink-secondary">
          One brief, sent to as many venues as you like. The more detail you
          give, the sharper the quotations.
        </p>
      </header>

      <QueryBanner params={query} />

      <form action={createEventAction} className="card mt-6 flex flex-col gap-4 p-8">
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
          <span className="label">Requirements (comma-separated)</span>
          <input
            className="input"
            name="requirements"
            placeholder="hybrid AV, dinner option, accessible venue"
            maxLength={240}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="label">Notes for venues (optional)</span>
          <textarea
            className="input min-h-24 resize-y"
            name="description"
            maxLength={600}
            placeholder="Anything a venue should know before quoting…"
          />
        </label>

        <SubmitButton className="btn-primary mt-1 w-full" pendingLabel="Creating…">
          Create brief
        </SubmitButton>
      </form>
    </main>
  );
}