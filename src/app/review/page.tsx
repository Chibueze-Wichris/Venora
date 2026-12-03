import { getApp } from '@/server/context';
import { QueryBanner } from '@/components/query-banner';
import { ReviewCard } from '@/components/review-card';

export const dynamic = 'force-dynamic';

type Search = { [key: string]: string | string[] | undefined };

export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const query = await searchParams;
  const { service } = await getApp();
  const queue = await service.reviewQueue();

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="t-micro-cap uppercase text-ink-mute">
            Human-in-the-loop
          </p>
          <h1 className="t-display-md text-ink">Review queue</h1>
          <p className="t-body-md mt-1 text-ink-mute">
            {queue.length === 0
              ? 'Nothing to review.'
              : `${queue.length} document${queue.length === 1 ? '' : 's'} awaiting confirmation.`}
          </p>
        </div>
        <a href="/dashboard" className="btn-ghost">
          ← Dashboard
        </a>
      </header>

      <QueryBanner params={query} />

      <section className="flex flex-col gap-4">
        {queue.length === 0 && (
          <div className="card-pad flex flex-col items-start gap-2">
            <p className="t-heading-sm text-ink">Queue is clear</p>
            <p className="t-body-md text-ink-mute">
              Every uploaded document has been confirmed or rejected. New
              uploads land here automatically.
            </p>
          </div>
        )}
        {queue.map(({ document, vendor, proposal }) => (
          <ReviewCard
            key={document.id}
            vendorName={vendor.name}
            vendorId={vendor.id}
            document={document}
            proposal={proposal}
          />
        ))}
      </section>

      <p className="t-caption text-ink-mute">
        Applying a review is the only way compliance state changes —
        extracted fields are proposals until a human confirms them.
      </p>
    </main>
  );
}