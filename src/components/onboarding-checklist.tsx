import Link from 'next/link';
import type { ChecklistStep } from '@/core/onboarding';

/**
 * First-booking checklist (PLAN §12). A short, self-retiring progress list:
 * each rung links straight to the action that completes it, and the whole
 * card disappears once the user has booked — onboarding that ends when the
 * work is done, not when a tour finishes.
 */
export function OnboardingChecklist({ steps }: { steps: ChecklistStep[] }) {
  return (
    <section
      aria-label="Getting started"
      className="card-soft mt-8 p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="t-heading-sm text-ink">Your first booking</h2>
        <p className="t-caption text-ink-secondary">
          <span className="tnum">{steps.filter((s) => s.done).length}</span> of{' '}
          <span className="tnum">{steps.length}</span> done
        </p>
      </div>
      <ol className="mt-5 flex flex-col divide-hairline divide-y">
        {steps.map((step, i) => (
          <li
            key={step.id}
            className="flex items-center gap-4 py-4 first:pt-0 last:pb-0"
          >
            {step.done ? (
              <span
                aria-hidden
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-pill bg-good-line text-good-ink"
              >
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none">
                  <path
                    d="M3.5 8.5l3 3 6-7"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            ) : (
              <span
                aria-hidden
                className="tnum flex h-7 w-7 shrink-0 items-center justify-center rounded-pill bg-primary text-xs font-medium text-on-primary"
              >
                {i + 1}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p
                className={`t-body-md ${step.done ? 'text-ink-secondary line-through decoration-hairline-input' : 'text-ink'}`}
              >
                {step.label}
              </p>
              <p className="t-caption text-ink-secondary">{step.detail}</p>
            </div>
            {step.done ? (
              <span className="pill-good shrink-0">Done</span>
            ) : (
              <Link
                href={step.href}
                className="btn-ghost t-button-sm shrink-0"
              >
                Go →
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}