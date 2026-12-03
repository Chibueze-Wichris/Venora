import { MeshBackdrop } from '@/components/mesh-backdrop';

/**
 * Phase-1 shell home. The real dashboard (summary cards + vendor table)
 * replaces this in Phase 5 once the core engine and store ports exist.
 */
export default function ShellHomePage() {
  return (
    <div className="relative">
      <div className="relative h-[280px] overflow-hidden border-b border-hairline bg-canvas">
        <MeshBackdrop className="absolute inset-0 h-full w-full" />
        <div className="relative mx-auto flex h-full max-w-6xl flex-col justify-center px-6">
          <p className="t-micro-cap mb-3 text-primary-deep">
            Venora · Vendor Compliance Hub
          </p>
          <h1 className="t-display-xl max-w-2xl text-ink">
            Know your vendors before you pay them.
          </h1>
          <p className="t-body-lg mt-4 max-w-xl text-ink-secondary">
            Vendor registry, document vault, extraction review, and computed
            compliance status — extraction proposes, humans dispose.
          </p>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-6 py-16">
        <div className="card-cream max-w-2xl">
          <h2 className="t-heading-md mb-2">Foundation phase</h2>
          <p className="t-body-md text-ink-secondary">
            The design shell is live. The compliance engine, document pipeline,
            and dashboard land in the next phases — see{' '}
            <code className="rounded-xs bg-canvas px-1.5 py-0.5 text-[13px]">
              docs/PLAN.md
            </code>{' '}
            for the phase board.
          </p>
        </div>
      </div>
    </div>
  );
}