"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { useSession } from "@/components/session-provider";
import { Skeleton } from "@/components/ui/status";
import { InlineError } from "@/components/ui/states";

/**
 * Role gate for a surface. Kept client-side for the demo because dev-auth mode
 * has no real session; the API still enforces every rule, so this is a
 * convenience, never the security boundary.
 */
export function RequireRole({
  allow,
  children,
  surface,
}: {
  allow: Array<"buyer" | "venue_manager" | "admin">;
  children: ReactNode;
  surface: string;
}) {
  const { session, loading, error, refresh } = useSession();

  if (loading) {
    return (
      <div className="mx-auto max-w-shell space-y-4 px-4 py-16 md:px-8" aria-busy="true">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-shell px-4 py-16 md:px-8">
        <InlineError error={error} onRetry={() => void refresh()} />
      </div>
    );
  }

  if (!session) {
    return (
      <EmptyGate
        title={`Sign in to open ${surface}`}
        body="Your briefs, quotes and bookings live behind your account."
        href="/login"
        action="Sign in"
      />
    );
  }

  if (!allow.includes(session.role as (typeof allow)[number])) {
    return (
      <EmptyGate
        title="This area belongs to another kind of account"
        body={`Your account is a ${session.role.replace("_", " ")} account. ${surface} is for ${allow
          .map((role) => role.replace("_", " "))
          .join(" and ")} accounts.`}
        href="/dashboard"
        action="Back to your dashboard"
      />
    );
  }

  return <>{children}</>;
}

function EmptyGate({
  title,
  body,
  href,
  action,
}: {
  title: string;
  body: string;
  href: string;
  action: string;
}) {
  return (
    <div className="mx-auto max-w-prose px-4 py-24 text-center md:px-8">
      <h1 className="font-display text-headline text-ink">{title}</h1>
      <p className="mx-auto mt-3 max-w-md text-body text-ink-muted">{body}</p>
      <Link href={href} className="btn btn-primary mt-6">
        {action}
      </Link>
    </div>
  );
}
