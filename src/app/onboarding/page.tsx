import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { QueryBanner } from '@/components/query-banner';
import {
  CompleteStep,
  EventStep,
  ProfileStep,
  ProgressRail,
} from '@/components/onboarding-steps';
import { getApp } from '@/server/context';
import { readSession } from '@/server/session-cookie';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Set up your workspace',
};

type Search = { [key: string]: string | string[] | undefined };

const STEP_COUNT = 3;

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

  const { service } = await getApp();
  const events = step === 2 ? await service.organiserEvents(session.email) : [];
  const venueCount = step === 2 ? (await service.directory()).length : 0;

  const titles = [
    'Tell us about you',
    'Brief your first event',
    "You're set up",
  ] as const;
  const subtitles = [
    'This is how you’ll appear across the marketplace. You can change it later.',
    'One brief is all it takes to start collecting quotations — skip it and browse first if you prefer.',
    'Here’s where your sourcing stands. Venora keeps every quotation honest from here.',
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
        <p className="t-body-md mt-2 text-ink-secondary">{subtitles[step]}</p>

        <div className="mt-8">
          {step === 0 && <ProfileStep name={session.name} company={session.company} />}
          {step === 1 && <EventStep />}
          {step === 2 && (
            <CompleteStep
              events={events.length}
              venues={venueCount}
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