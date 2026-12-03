import type { Metadata } from 'next';
import Link from 'next/link';
import { MeshBackdrop } from '@/components/mesh-backdrop';
import { QueryBanner } from '@/components/query-banner';
import { LoginForm } from '@/components/login-form';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to Venora — venue sourcing for corporate events.',
};

type Search = { [key: string]: string | string[] | undefined };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const query = await searchParams;
  const next = typeof query.next === 'string' ? query.next : undefined;

  return (
    <main className="relative overflow-hidden">
      <MeshBackdrop className="pointer-events-none absolute inset-x-0 top-0 h-[320px] w-full" />
      <div className="relative mx-auto flex w-full max-w-md flex-col gap-6 px-6 pb-20 pt-20 sm:pt-28">
        <div className="flex flex-col items-center gap-2 text-center">
          <span
            aria-hidden
            className="inline-block h-3.5 w-3.5 rotate-45 rounded-[3px] bg-primary"
          />
          <h1 className="t-display-md text-ink">Welcome back</h1>
          <p className="t-body-md text-ink-secondary">
            Sign in to source venues for your next event — or create your
            workspace in thirty seconds.
          </p>
        </div>

        <QueryBanner params={query} />

        <LoginForm next={next} />

        <div className="card-soft p-4">
          <p className="t-caption text-ink-secondary">
            <span className="font-medium">Demo mode.</span> Any valid email
            and a password of 6+ characters creates your workspace — name and
            company optional. Browse the directory freely; signing in lets you
            post event briefs, send enquiries, and accept quotations.
          </p>
        </div>

        <p className="t-caption text-center text-ink-mute">
          New here?{' '}
          <Link href="/#how-it-works" className="text-primary hover:underline">
            See how Venora works
          </Link>
        </p>
      </div>
    </main>
  );
}