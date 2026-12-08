"use client";

import { Button } from "@/components/ui/button";
import type { ApiError } from "@/lib/api/client";
import { errorMessage } from "@/lib/use-api";

/**
 * The four states every data surface owes its user, in one file, so no screen
 * ships with a spinner forever or a blank panel where an error should be.
 */

export function LoadingPanel({ label = "Loading" }: { label?: string }) {
  return (
    <div
      className="flex min-h-[200px] flex-col items-center justify-center gap-3 rounded-xl border border-line bg-surface text-sm text-ink-muted"
      role="status"
      aria-live="polite"
    >
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-cobalt border-t-transparent" aria-hidden="true" />
      {label}…
    </div>
  );
}

export function InlineError({
  error,
  onRetry,
}: {
  error: ApiError;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-xl border border-danger/30 bg-danger-tint p-6" role="alert">
      <p className="text-sm font-semibold text-danger">{errorMessage(error)}</p>
      <p className="mt-1 text-sm text-ink-muted">
        Nothing was lost. {error.status ? `Reference: ${error.code}.` : ""}
      </p>
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry} className="mt-4">
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-surface p-10 text-center">
      <h3 className="font-display text-2xl text-ink">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">{body}</p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}
