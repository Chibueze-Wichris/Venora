import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { QueryBanner } from '@/components/query-banner';
import {
  CompleteStep,
  DocumentStep,
  ProfileStep,
  ProgressRail,
  VendorStep,
} from '@/components/onboarding-steps';
import { getApp } from '@/server/context';
import { readSession } from '@/server/session-cookie';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Set up your workspace',
};

type Search = { [key: string]: string | string[] | undefined };

const STEP_COUNT = 4;

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const session = await readSession();
  if (!session) redirect('/login?next=%2Fonboarding');

  const query = await searchParams;
  const param = typeof query.step === 'string' ? Number(query.step) : NaN;
  // URL wins (actions redirect with an explicit step), else the persisted
  // cursor; finished users re-seeing the page land on the done step.
  const step = Number.isInteger(param) && param >= 0 && param < STEP_COUNT
    ? param
    : Math.min(session.step, STEP_COUNT - 1);

  const { store, service } = await getApp();
  const vendors =
    step === 2 ? await store.listVendors() : [];
  const summary = step === 3 ? await service.dashboard() : null;

  const titles = [
    'Tell us about you',
    'Add your first vendor',
    'Attach a document',
    "You're set up",
  ] as const;
  const subtitles = [
    'This is how you’ll appear across the workspace. You can change it later.',
    'Compliance tracks from the name. Paperwork follows.',
    'Upload one real document and watch the review queue come alive — or skip and do it later.',
    'Here’s what your workspace looks like. Venora keeps statuses honest from here.',
  ] as const;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-6 py-12">
      <header className="flex flex-col gap-4">
        <p className="t-micro-cap uppercase text-ink-mute">
          Set up your workspace · Step {step + 1} of {STEP_COUNT}
        </p>
        <ProgressRail step={step} />
      </header>

      <QueryBanner params={query} />

      <section className="card p-8">
        <h1 className="t-display-md text-ink">{titles[step]}</h1>
        <p className="t-body-md mt-2 text-ink-mute">{subtitles[step]}</p>

        <div className="mt-8">
          {step === 0 && <ProfileStep name={session.name} company={session.company} />}
          {step === 1 && <VendorStep />}
          {step === 2 && <DocumentStep vendors={vendors} />}
          {step === 3 && summary && (
            <CompleteStep
              vendors={summary.totals.vendors}
              documents={summary.totals.documents}
              reviewCount={summary.reviewCount}
              name={session.name}
            />
          )}
        </div>
      </section>

      <p className="t-caption text-center text-ink-mute">
        Progress is saved as you go — refresh safely.
      </p>
    </main>
  );
}