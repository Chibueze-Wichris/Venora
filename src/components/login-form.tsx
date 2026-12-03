'use client';

import { signInAction } from '@/server/auth-actions';
import { SubmitButton } from './submit-button';

/**
 * Login form — Stripe input geometry (hairline-input border, 6px radius,
 * indigo focus ring) inside one card, one filled pill. Plain form action:
 * works without JS; the pending state comes from useFormStatus.
 */
export function LoginForm({ next }: { next?: string }) {
  return (
    <form action={signInAction} className="card flex flex-col gap-4 p-8">
      {next && <input type="hidden" name="next" value={next} />}
      <label className="flex flex-col gap-1">
        <span className="label">Email</span>
        <input
          className="input"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          required
          maxLength={160}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="label">Your name</span>
          <input
            className="input"
            name="name"
            autoComplete="name"
            placeholder="Ada Lovelace"
            maxLength={80}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="label">Company</span>
          <input
            className="input"
            name="company"
            autoComplete="organization"
            placeholder="Acme Robotics"
            maxLength={120}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className="label">Password</span>
        <input
          className="input"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          required
          minLength={6}
          maxLength={128}
        />
      </label>
      <SubmitButton className="btn-primary mt-1 w-full" pendingLabel="Signing in…">
        Sign in
      </SubmitButton>
    </form>
  );
}