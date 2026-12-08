"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { useSession } from "@/components/session-provider";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/status";
import { ApiError } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";

const STEPS = ["Account", "Company", "Booking habits"] as const;

const INTERESTS = [
  "Conferences",
  "Training days",
  "Board meetings",
  "Team off-sites",
  "Private dining",
  "Client entertaining",
];

const TEAM_SIZES = ["10–20", "20–50", "50–100", "100–250", "250+"];
const FREQUENCIES = ["One-off", "Quarterly", "Monthly", "Fortnightly", "Weekly"];

export default function OnboardingPage() {
  return (
    <Suspense fallback={null}>
      <Onboarding />
    </Suspense>
  );
}

function Onboarding() {
  const router = useRouter();
  const params = useSearchParams();
  const { session, refresh } = useSession();
  const next = params.get("next") ?? "/briefs/new";

  const [step, setStep] = useState(0);
  const [company, setCompany] = useState(session?.business_name ?? "");
  const [industry, setIndustry] = useState("");
  const [teamSize, setTeamSize] = useState("");
  const [frequency, setFrequency] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  async function finish() {
    setBusy(true);
    setError(null);
    try {
      await endpoints.onboard({
        company_name: company,
        industry: industry || null,
        team_size: teamSize || null,
        booking_frequency: frequency || null,
        interests,
      });
      await refresh();
      router.push(next);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause : null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-shell gap-10 px-4 py-14 md:grid-cols-12 md:px-8">
      {/* Brand panel */}
      <aside className="hidden md:col-span-5 md:block">
        <div className="sticky top-24 rounded-2xl bg-[#0A0F1C] p-8 text-[#F7F5F0]">
          <span className="font-display text-2xl">Venora</span>
          <h2 className="mt-8 font-display text-3xl leading-tight">
            Two minutes of setup. Then every brief is one paragraph.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[#F7F5F0]/75">
            Your company details let venues price correctly and let finance see a clean invoice trail.
            Nothing here is sold or shared.
          </p>
          <ul className="mt-8 space-y-3 border-t border-[#F7F5F0]/20 pt-6 text-sm text-[#F7F5F0]/85">
            <li>· Company name appears on the venue&apos;s enquiry</li>
            <li>· Team size helps with minimum-spend conversations</li>
            <li>· Booking frequency tunes how early we nudge you</li>
          </ul>
        </div>
      </aside>

      <div className="md:col-span-7">
        <ol className="flex items-center gap-2 text-sm" aria-label="Progress">
          {STEPS.map((label, index) => (
            <li key={label} className="flex items-center gap-2">
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full font-mono text-xs ${
                  step === index
                    ? "bg-cobalt text-white"
                    : step > index
                      ? "bg-success-tint text-success"
                      : "border border-line text-ink-muted"
                }`}
                aria-current={step === index ? "step" : undefined}
              >
                {step > index ? "✓" : index + 1}
              </span>
              <span className={step === index ? "text-ink" : "text-ink-muted"}>{label}</span>
              {index < STEPS.length - 1 ? (
                <span className="mx-1 h-px w-6 bg-line" aria-hidden="true" />
              ) : null}
            </li>
          ))}
        </ol>

        {error ? (
          <div className="mt-6">
            <Alert tone="danger" title={error.message} />
          </div>
        ) : null}

        <div className="card mt-5 p-6">
          {step === 0 ? (
            <div>
              <h1 className="font-display text-3xl text-ink">Your account</h1>
              <p className="mt-2 text-sm text-ink-muted">
                {session
                  ? `Signed in as ${session.email}.`
                  : "You can create the account later — this demo signs you in as the seeded buyer."}
              </p>
              <dl className="mt-6 space-y-3">
                <div className="rounded-lg bg-surface-raised p-4">
                  <dt className="text-caption uppercase tracking-widest text-ink-muted">Email</dt>
                  <dd className="mt-1 text-sm text-ink">
                    {session?.email ?? "claire.bennett@midlandsadvisory.co.uk"}
                  </dd>
                </div>
                <div className="rounded-lg bg-surface-raised p-4">
                  <dt className="text-caption uppercase tracking-widest text-ink-muted">Role</dt>
                  <dd className="mt-1 text-sm capitalize text-ink">
                    {session?.role ?? "buyer"}
                  </dd>
                </div>
              </dl>
              <div className="mt-6 flex justify-end">
                <Button onClick={() => setStep(1)}>Continue</Button>
              </div>
            </div>
          ) : null}

          {step === 1 ? (
            <div>
              <h1 className="font-display text-3xl text-ink">Your company</h1>
              <div className="mt-6 space-y-4">
                <label className="block">
                  <span className="label">Company name</span>
                  <input
                    className="field"
                    placeholder="Midlands Advisory Ltd"
                    value={company}
                    onChange={(event) => setCompany(event.target.value)}
                  />
                </label>
                <label className="block">
                  <span className="label">Industry</span>
                  <input
                    className="field"
                    placeholder="Professional services"
                    value={industry}
                    onChange={(event) => setIndustry(event.target.value)}
                  />
                </label>
                <fieldset>
                  <legend className="label">Team size</legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {TEAM_SIZES.map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setTeamSize(size)}
                        aria-pressed={teamSize === size}
                        className={`rounded-full border px-3 py-1.5 text-sm ${
                          teamSize === size
                            ? "border-cobalt bg-cobalt/10 text-cobalt"
                            : "border-line text-ink-muted hover:text-ink"
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>
              <div className="mt-6 flex justify-between">
                <Button variant="ghost" onClick={() => setStep(0)}>
                  Back
                </Button>
                <Button onClick={() => setStep(2)} disabled={company.trim().length === 0}>
                  Continue
                </Button>
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div>
              <h1 className="font-display text-3xl text-ink">How you book</h1>
              <fieldset className="mt-6">
                <legend className="label">How often do you book event space?</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {FREQUENCIES.map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setFrequency(value)}
                      aria-pressed={frequency === value}
                      className={`rounded-full border px-3 py-1.5 text-sm ${
                        frequency === value
                          ? "border-cobalt bg-cobalt/10 text-cobalt"
                          : "border-line text-ink-muted hover:text-ink"
                      }`}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="mt-6">
                <legend className="label">What do you usually run?</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {INTERESTS.map((value) => {
                    const active = interests.includes(value);
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() =>
                          setInterests((current) =>
                            current.includes(value)
                              ? current.filter((item) => item !== value)
                              : [...current, value],
                          )
                        }
                        aria-pressed={active}
                        className={`rounded-full border px-3 py-1.5 text-sm ${
                          active
                            ? "border-cobalt bg-cobalt/10 text-cobalt"
                            : "border-line text-ink-muted hover:text-ink"
                        }`}
                      >
                        {value}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="mt-6 flex items-center justify-between">
                <Button variant="ghost" onClick={() => setStep(1)}>
                  Back
                </Button>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    className="text-sm text-ink-muted hover:text-ink"
                    onClick={() => router.push(next)}
                  >
                    Skip for now
                  </button>
                  <Button onClick={finish} loading={busy}>
                    Finish setup
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
