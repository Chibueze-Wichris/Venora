"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/status";
import { useSession } from "@/components/session-provider";
import { setDevIdentity } from "@/lib/api/client";
import { authConfigured, supabaseBrowser } from "@/lib/supabase/browser";

/**
 * Sign in.
 *
 * Two paths, one screen:
 * - Supabase email + password when the project is configured;
 * - a dev identity switcher when it is not, so the demo can be walked through
 *   without an email account. The API refuses dev auth on a deployed instance,
 *   so this path cannot leak into production.
 */
export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginView />
    </Suspense>
  );
}

function LoginView() {
  const router = useRouter();
  const params = useSearchParams();
  const { refresh, devIdentity } = useSession();
  const next = params.get("next") ?? "/dashboard";

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const supabase = supabaseBrowser();
  // Guarded here as well as in dev-auth.ts: this page is the one place the
  // switcher markup exists, so the check is made where it is rendered.
  const showDev = devIdentity;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    if (!supabase) return;
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error: signUpError } = await supabase.auth.signUp({ email, password });
        if (signUpError) throw signUpError;
        setMessage(
          "Account created. If your project has email confirmation on, check your inbox before signing in.",
        );
        setMode("signin");
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
        await refresh();
        router.push(next);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  function enterAs(who: "buyer" | "venue" | "admin") {
    const identities = {
      buyer: { email: "claire.bennett@midlandsadvisory.co.uk", role: "buyer", home: "/dashboard" },
      venue: { email: "tom.harding@watersideleicester.co.uk", role: "venue_manager", home: "/console" },
      admin: { email: "ops@venora.co.uk", role: "admin", home: "/admin" },
    }[who];

    setDevIdentity(identities.email, identities.role);
    window.location.href = identities.home;
  }

  return (
    <div className="mx-auto grid max-w-shell gap-10 px-4 py-14 md:grid-cols-2 md:px-8">
      <div className="max-w-md">
        <p className="text-caption uppercase tracking-widest text-ink-muted">Welcome back</p>
        <h1 className="mt-2 font-display text-headline text-ink">
          Sign in to your briefs, quotes and bookings.
        </h1>
        <p className="mt-3 text-sm text-ink-muted">
          Buyers, venue teams and Venora ops all sign in here. Your role decides which surface opens.
        </p>

        {authConfigured && supabase ? (
          <form onSubmit={submit} className="mt-8 space-y-4">
            {error ? (
              <Alert tone="danger" title={error} />
            ) : null}
            {message ? <Alert tone="success" title={message} /> : null}

            <label className="block">
              <span className="label">Work email</span>
              <input
                type="email"
                required
                autoComplete="email"
                className="field"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>

            <label className="block">
              <span className="label">Password</span>
              <input
                type="password"
                required
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                minLength={8}
                className="field"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              {mode === "signup" ? (
                <span className="mt-1 block text-caption text-ink-muted">
                  At least 8 characters. Use something you have not used elsewhere.
                </span>
              ) : null}
            </label>

            <Button type="submit" loading={busy} className="w-full" size="lg">
              {mode === "signup" ? "Create account" : "Sign in"}
            </Button>

            <p className="text-center text-sm text-ink-muted">
              {mode === "signup" ? "Already have an account?" : "New to Venora?"}{" "}
              <button
                type="button"
                className="text-cobalt hover:underline"
                onClick={() => setMode(mode === "signup" ? "signin" : "signup")}
              >
                {mode === "signup" ? "Sign in" : "Create one"}
              </button>
            </p>
          </form>
        ) : showDev ? (
          <div className="mt-8 rounded-xl border border-line bg-surface p-5">
            <p className="text-sm font-medium text-ink">Demo accounts</p>
            <p className="mt-1 text-sm text-ink-muted">
              Local development only — this is never shown on a deployed site. Each account sees a
              different surface of the same data.
            </p>
            <div className="mt-4 space-y-2">
              <button type="button" className="btn btn-secondary w-full justify-between" onClick={() => enterAs("buyer")}>
                <span>Buyer — Midlands Advisory</span>
                <span className="font-mono text-caption">Claire</span>
              </button>
              <button type="button" className="btn btn-secondary w-full justify-between" onClick={() => enterAs("venue")}>
                <span>Venue — Waterside</span>
                <span className="font-mono text-caption">Tom</span>
              </button>
              <button type="button" className="btn btn-secondary w-full justify-between" onClick={() => enterAs("admin")}>
                <span>Venora ops</span>
                <span className="font-mono text-caption">Admin</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-8">
            <Alert
              tone="warning"
              title="Sign-in is not configured on this deployment"
            >
              Email sign-in needs the Supabase project URL and publishable key. Until they are set,
              this deployment cannot authenticate anyone — it is not an open door, it is a closed one.
            </Alert>
            <p className="mt-4 text-sm text-ink-muted">
              You can still browse venues and read about the product without signing in.
            </p>
            <Link href="/venues" className="btn btn-secondary mt-4 w-full">
              Browse venues
            </Link>
          </div>
        )}
      </div>

      <aside className="hidden md:block">
        <div className="rounded-2xl border border-line bg-surface p-8">
          <p className="text-caption uppercase tracking-widest text-ink-muted">Why an account</p>
          <ul className="mt-4 space-y-4 text-sm">
            <li>
              <p className="font-medium text-ink">One brief, many venues</p>
              <p className="mt-1 text-ink-muted">
                Your brief is sent once. Replies land in one place, itemised the same way.
              </p>
            </li>
            <li>
              <p className="font-medium text-ink">No double-booking</p>
              <p className="mt-1 text-ink-muted">
                A quote can only be accepted once, and the venue confirms the date before it counts.
              </p>
            </li>
            <li>
              <p className="font-medium text-ink">A record you can forward</p>
              <p className="mt-1 text-ink-muted">
                Every quote keeps its line items, VAT and validity, ready for finance.
              </p>
            </li>
          </ul>
          <p className="mt-8 border-t border-line pt-4 text-caption text-ink-muted">
            Prefer not to sign up yet?{" "}
            <Link href="/venues" className="text-cobalt hover:underline">
              Browse venues first
            </Link>
            .
          </p>
        </div>
      </aside>
    </div>
  );
}
