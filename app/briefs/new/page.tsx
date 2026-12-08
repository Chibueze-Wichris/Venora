"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

import { useSession } from "@/components/session-provider";
import { Button } from "@/components/ui/button";
import { Alert, Skeleton } from "@/components/ui/status";
import { ApiError } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import type { BriefDraft, BriefFields, Match } from "@/lib/api/types";
import { LAYOUT_LABELS, type Layout } from "@/lib/api/types";
import { longDate, toInputDate } from "@/lib/dates";
import { money } from "@/lib/money";

const EXAMPLE =
  "We need a venue in Leicester for 60 employees for a full-day strategy workshop on 14 Jan 2027. Classroom seating, lunch, refreshments, a projector and two breakout rooms. Budget £3,000.";

const REQUIRED: Array<keyof BriefFields> = [
  "event_type",
  "headcount",
  "event_date",
  "layout",
  "start_time",
  "end_time",
  "catering",
  "budget_pence",
  "accessibility_required",
];

const LABELS: Record<string, string> = {
  event_type: "Event type",
  headcount: "Headcount",
  event_date: "Date",
  layout: "Layout",
  start_time: "Start",
  end_time: "End",
  catering: "Catering",
  budget_pence: "Budget",
  accessibility_required: "Accessibility",
};

export default function NewBriefPage() {
  return (
    <Suspense fallback={<BriefSkeleton />}>
      <NewBrief />
    </Suspense>
  );
}

function BriefSkeleton() {
  return (
    <div className="mx-auto max-w-shell px-4 py-12 md:px-8">
      <Skeleton className="h-8 w-72" />
      <Skeleton className="mt-6 h-64 w-full" />
    </div>
  );
}

function NewBrief() {
  const router = useRouter();
  const params = useSearchParams();
  const { session, loading: sessionLoading } = useSession();

  const [text, setText] = useState("");
  const [draft, setDraft] = useState<BriefDraft | null>(null);
  const [fields, setFields] = useState<BriefFields>({} as BriefFields);
  const [parsing, setParsing] = useState(false);
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [matching, setMatching] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [relaxed, setRelaxed] = useState(false);

  const presetVenue = params.get("venue");
  const presetVenues = params.get("venues");

  useEffect(() => {
    if (presetVenue) setSelected([presetVenue]);
    if (presetVenues) setSelected(presetVenues.split(",").filter(Boolean));
  }, [presetVenue, presetVenues]);

  const completeness = useMemo(() => {
    let filled = 0;
    for (const key of REQUIRED) {
      const value = fields[key];
      if (key === "accessibility_required") {
        if (value === true || value === false) filled += 1;
        continue;
      }
      if (value !== undefined && value !== null && value !== "" && value !== 0) filled += 1;
    }
    return { filled, total: REQUIRED.length };
  }, [fields]);

  const canMatch = Boolean(fields.headcount && fields.layout);
  const complete = completeness.filled >= 7;

  async function parse() {
    if (!text.trim()) return;
    setParsing(true);
    setError(null);
    try {
      const result = await endpoints.parseBrief(text);
      setDraft(result);
      setFields((current) => ({ ...current, ...result.fields }));
    } catch (cause) {
      setError(cause instanceof ApiError ? cause : null);
    } finally {
      setParsing(false);
    }
  }

  async function findVenues() {
    if (!canMatch) return;
    setMatching(true);
    setError(null);
    try {
      const result = await endpoints.matchVenues({
        headcount: fields.headcount as number,
        layout: (fields.layout as string) ?? "classroom",
        budget_pence: fields.budget_pence ?? undefined,
        accessibility_required: fields.accessibility_required === true,
        breakout_rooms: fields.breakout_rooms ?? 0,
        catering: fields.catering ?? null,
        av: fields.av ?? [],
      });
      setMatches(result.matches);
      setRelaxed(result.relaxed);
      setSelected((current) => (current.length ? current : result.matches.slice(0, 3).map((m) => m.venue_id)));
    } catch (cause) {
      setError(cause instanceof ApiError ? cause : null);
    } finally {
      setMatching(false);
    }
  }

  async function sendBrief() {
    if (!session?.business_id) {
      router.push("/onboarding?next=/briefs/new");
      return;
    }
    if (!selected.length) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await endpoints.createBrief({
        title: fields.event_type
          ? `${fields.event_type.replace("_", " ")} — ${fields.headcount ?? ""} guests`
          : `Event brief — ${fields.headcount ?? ""} guests`,
        fields,
        brief_text: text,
        venue_ids: selected,
      });
      router.push(`/briefs/${created.id}/quotes`);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause : null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-shell px-4 py-10 md:px-8 md:py-14">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
        <div>
          <p className="text-caption uppercase tracking-widest text-ink-muted">New brief</p>
          <h1 className="mt-2 font-display text-headline text-ink">
            Describe the day. We&apos;ll do the reading.
          </h1>
          <p className="mt-2 max-w-xl text-sm text-ink-muted">
            Plain English is fine. Venora extracts what it can, leaves what it cannot blank, and
            never invents a date.
          </p>
        </div>
        {sessionLoading ? null : !session?.business_id ? (
          <a href="/onboarding?next=/briefs/new" className="btn btn-secondary">
            Add company details
          </a>
        ) : null}
      </div>

      {error ? (
        <div className="mt-6">
          <Alert tone="danger" title={error.message}>
            {error.code === "onboarding_required" ? (
              <a href="/onboarding?next=/briefs/new" className="underline">
                Add your company details first
              </a>
            ) : null}
          </Alert>
        </div>
      ) : null}

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Left: the sentence */}
        <div className="lg:col-span-7">
          <div className="card p-5">
            <label htmlFor="brief" className="label">
              What is the event?
            </label>
            <textarea
              id="brief"
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={6}
              placeholder={EXAMPLE}
              className="field mt-2 resize-y py-3 leading-relaxed"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                className="text-sm text-cobalt hover:underline"
                onClick={() => setText(EXAMPLE)}
              >
                Use the example brief
              </button>
              <Button onClick={parse} loading={parsing} variant="secondary">
                Read my brief
              </Button>
            </div>
          </div>

          {/* Structured fields, editable — the parser proposes, the buyer disposes */}
          <div className="card mt-5 p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl text-ink">The structured brief</h2>
              <span
                className={`chip border ${
                  complete
                    ? "border-success/25 bg-success-tint text-success"
                    : "border-warning/25 bg-warning-tint text-warning"
                }`}
              >
                {completeness.filled} of {completeness.total} complete
              </span>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Headcount" hint="People attending">
                <input
                  type="number"
                  min={1}
                  className="field"
                  value={fields.headcount ?? ""}
                  onChange={(event) =>
                    setFields({ ...fields, headcount: Number(event.target.value) || undefined })
                  }
                />
              </Field>

              <Field label="Layout">
                <select
                  className="field"
                  value={fields.layout ?? ""}
                  onChange={(event) =>
                    setFields({ ...fields, layout: (event.target.value || undefined) as Layout })
                  }
                >
                  <option value="">Choose a layout</option>
                  {Object.entries(LAYOUT_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>

              <Field
                label="Event date"
                inferred={fields.inferred?.includes("event_date")}
              >
                <input
                  type="date"
                  className="field"
                  value={toInputDate(fields.event_date ?? null)}
                  onChange={(event) =>
                    setFields({ ...fields, event_date: (event.target.value || null) as never })
                  }
                />
              </Field>

              <Field label="Budget" hint="VAT inclusive, total">
                <input
                  type="number"
                  step={50}
                  className="field"
                  value={fields.budget_pence ? fields.budget_pence / 100 : ""}
                  onChange={(event) =>
                    setFields({
                      ...fields,
                      budget_pence: event.target.value
                        ? Math.round(Number(event.target.value) * 100)
                        : undefined,
                    })
                  }
                />
              </Field>

              <Field label="Start" inferred={fields.inferred?.includes("startTime")}>
                <input
                  type="time"
                  className="field"
                  value={fields.start_time ?? ""}
                  onChange={(event) => setFields({ ...fields, start_time: event.target.value })}
                />
              </Field>

              <Field label="End" inferred={fields.inferred?.includes("endTime")}>
                <input
                  type="time"
                  className="field"
                  value={fields.end_time ?? ""}
                  onChange={(event) => setFields({ ...fields, end_time: event.target.value })}
                />
              </Field>

              <Field label="Catering">
                <input
                  type="text"
                  className="field"
                  placeholder="e.g. Lunch & refreshments"
                  value={fields.catering ?? ""}
                  onChange={(event) => setFields({ ...fields, catering: event.target.value })}
                />
              </Field>

              <Field label="Breakout rooms">
                <input
                  type="number"
                  min={0}
                  max={10}
                  className="field"
                  value={fields.breakout_rooms ?? 0}
                  onChange={(event) =>
                    setFields({ ...fields, breakout_rooms: Number(event.target.value) })
                  }
                />
              </Field>
            </div>

            <fieldset className="mt-4">
              <legend className="label">Accessibility needs</legend>
              <div className="mt-2 flex gap-2">
                {[
                  { value: true, label: "Step-free required" },
                  { value: false, label: "No requirement" },
                ].map((option) => (
                  <button
                    key={String(option.value)}
                    type="button"
                    onClick={() => setFields({ ...fields, accessibility_required: option.value })}
                    aria-pressed={fields.accessibility_required === option.value}
                    className={`rounded-full border px-3 py-1.5 text-sm ${
                      fields.accessibility_required === option.value
                        ? "border-cobalt bg-cobalt/10 text-cobalt"
                        : "border-line text-ink-muted hover:text-ink"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {fields.accessibility_required === undefined ? (
                <p className="mt-2 text-caption text-warning">
                  Not answered yet — venues can only promise step-free access if you ask.
                </p>
              ) : null}
            </fieldset>

            <div className="mt-5 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
              <Button onClick={findVenues} loading={matching} disabled={!canMatch}>
                Find venues
              </Button>
            </div>
            {!canMatch ? (
              <p className="mt-2 text-right text-caption text-ink-muted">
                Add a headcount and layout to match venues.
              </p>
            ) : null}
          </div>
        </div>

        {/* Right: matching results */}
        <aside className="lg:col-span-5">
          <div className="lg:sticky lg:top-24">
            {matches === null ? (
              <div className="card p-6">
                <p className="text-caption uppercase tracking-widest text-ink-muted">Matching</p>
                <h2 className="mt-2 font-display text-2xl text-ink">Nothing to compare yet</h2>
                <p className="mt-2 text-sm text-ink-muted">
                  Venues are only shown when their real seat counts can hold your group in your
                  chosen layout. A large room that cannot seat 60 classroom does not appear with a
                  high percentage.
                </p>
                <ul className="mt-4 space-y-2 text-sm text-ink-muted">
                  <li>· Capacity is checked per layout, not on a headline maximum</li>
                  <li>· Breakout rooms and step-free access are scored, and warned about</li>
                  <li>· Budget is compared with money, never with a model&apos;s opinion</li>
                </ul>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-ink-muted">
                    <span className="font-mono tabular text-ink">{matches.length}</span> venues can
                    host this
                  </p>
                  {relaxed ? (
                    <span className="chip border border-warning/25 bg-warning-tint text-warning">
                      Layout relaxed
                    </span>
                  ) : null}
                </div>

                {relaxed ? (
                  <Alert tone="warning" title="No venue matched that exact layout">
                    These are the closest alternatives. Nothing was hidden to fill the list.
                  </Alert>
                ) : null}

                <ul className="space-y-3">
                  {matches.map((match) => {
                    const picked = selected.includes(match.venue_id);
                    return (
                      <li key={match.venue_id}>
                        <button
                          type="button"
                          onClick={() =>
                            setSelected((current) =>
                              current.includes(match.venue_id)
                                ? current.filter((id) => id !== match.venue_id)
                                : [...current, match.venue_id],
                            )
                          }
                          aria-pressed={picked}
                          className={`w-full rounded-xl border p-4 text-left transition-colors ${
                            picked
                              ? "border-cobalt bg-cobalt/5"
                              : "border-line bg-surface hover:border-cobalt/40"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-medium text-ink">{match.name}</p>
                              <p className="text-caption text-ink-muted">
                                {match.area} · {match.best_space_name}
                              </p>
                            </div>
                            <span className="text-right">
                              <span className="block font-mono text-lg tabular text-ink">
                                {match.score}
                              </span>
                              <span className="text-caption text-ink-muted">fit</span>
                            </span>
                          </div>
                          <p className="mt-2 text-sm leading-relaxed text-ink-muted">{match.why}</p>
                          <div className="mt-3 flex items-center justify-between border-t border-line pt-2">
                            <span className="text-caption text-ink-muted">
                              Seats {match.capacity} · from
                            </span>
                            <span className="font-mono text-sm tabular text-ink">
                              {match.from_pence ? money(match.from_pence) : "on request"}
                            </span>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>

                <Button
                  className="w-full"
                  size="lg"
                  onClick={sendBrief}
                  loading={submitting}
                  disabled={selected.length === 0}
                >
                  Send brief to {selected.length} {selected.length === 1 ? "venue" : "venues"}
                </Button>
                <p className="text-center text-caption text-ink-muted">
                  Venues reply with itemised quotes. Nothing is booked until you accept one and the
                  venue confirms.
                </p>
                {draft && fields.event_date ? (
                  <p className="text-center text-caption text-ink-muted">
                    Date read as {longDate(fields.event_date as unknown as string)}
                  </p>
                ) : null}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({
  label,
  hint,
  inferred,
  children,
}: {
  label: string;
  hint?: string;
  inferred?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="label flex items-center gap-2">
        {label}
        {inferred ? (
          <span className="chip border border-warning/25 bg-warning-tint text-warning">Inferred</span>
        ) : null}
      </span>
      {children}
      {hint ? <span className="mt-1 block text-caption text-ink-muted">{hint}</span> : null}
    </label>
  );
}
