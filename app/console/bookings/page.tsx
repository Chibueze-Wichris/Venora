"use client";

import Link from "next/link";
import { useState } from "react";

import { RequireRole } from "@/components/require-role";
import { Button } from "@/components/ui/button";
import { Alert, StatusChip } from "@/components/ui/status";
import { EmptyState, InlineError, LoadingPanel } from "@/components/ui/states";
import { ApiError } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import type { Booking } from "@/lib/api/types";
import { longDate, relativeTime } from "@/lib/dates";
import { money } from "@/lib/money";
import { useApi } from "@/lib/use-api";

/**
 * The venue's confirmed business.
 *
 * The one action that matters here is confirming a booking the buyer has sent.
 * It is deliberately a single press: the buyer has already accepted the price,
 * so a second round of negotiation would only lose the date.
 */
export default function ConsoleBookingsPage() {
  return (
    <RequireRole allow={["venue_manager"]} surface="your bookings">
      <Bookings />
    </RequireRole>
  );
}

function Bookings() {
  const { status, data, error, retry } = useApi(() => endpoints.venueBookings(), []);

  if (status === "loading") {
    return (
      <div className="mx-auto max-w-shell px-4 py-14 md:px-8">
        <LoadingPanel label="Loading bookings" />
      </div>
    );
  }

  if (status === "error" || !data) {
    return (
      <div className="mx-auto max-w-shell px-4 py-14 md:px-8">
        {error ? <InlineError error={error} onRetry={retry} /> : null}
      </div>
    );
  }

  const bookings = data.bookings ?? [];
  const awaiting = bookings.filter(
    (booking) => booking.status === "requested" || booking.status === "awaiting_confirmation",
  );
  const rest = bookings.filter(
    (booking) => booking.status !== "requested" && booking.status !== "awaiting_confirmation",
  );

  return (
    <div className="mx-auto max-w-shell px-4 py-10 md:px-8 md:py-14">
      <Link href="/console" className="text-sm text-ink-muted hover:text-ink">
        ← Inbox
      </Link>

      <div className="mt-4">
        <p className="text-caption uppercase tracking-widest text-ink-muted">Venue console</p>
        <h1 className="mt-2 font-display text-headline text-ink">Bookings</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-muted">
          A booking exists when a buyer accepts a quote. Confirming it locks the date; the deposit
          follows on your usual terms.
        </p>
      </div>

      {bookings.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No bookings yet"
            body="Send a quote on an enquiry and, when the buyer accepts it, the booking appears here for you to confirm."
            action={
              <Link href="/console" className="btn btn-secondary">
                Back to enquiries
              </Link>
            }
          />
        </div>
      ) : (
        <>
          {awaiting.length > 0 ? (
            <section className="mt-8" aria-labelledby="awaiting">
              <div className="flex items-center gap-2">
                <h2 id="awaiting" className="font-display text-2xl text-ink">
                  Needs your confirmation
                </h2>
                <StatusChip tone="warning">{awaiting.length}</StatusChip>
              </div>
              <p className="mt-1 text-sm text-ink-muted">
                The buyer has accepted your price. Confirm to hold the room — the buyer is told either
                way.
              </p>
              <div className="mt-4 space-y-4">
                {awaiting.map((booking) => (
                  <BookingCard key={booking.id} booking={booking} onChanged={retry} actionable />
                ))}
              </div>
            </section>
          ) : null}

          {rest.length > 0 ? (
            <section className="mt-10" aria-labelledby="settled">
              <h2 id="settled" className="font-display text-2xl text-ink">
                On the books
              </h2>
              <div className="mt-4 space-y-4">
                {rest.map((booking) => (
                  <BookingCard key={booking.id} booking={booking} onChanged={retry} />
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}

const TONE: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  confirmed: "success",
  completed: "neutral",
  cancelled: "danger",
  awaiting_confirmation: "warning",
  requested: "warning",
};

const LABEL: Record<string, string> = {
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  awaiting_confirmation: "Awaiting your confirmation",
  requested: "New request",
};

function BookingCard({
  booking,
  onChanged,
  actionable = false,
}: {
  booking: Booking;
  onChanged: () => void;
  actionable?: boolean;
}) {
  const [busy, setBusy] = useState<"confirm" | "cancel" | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  async function act(kind: "confirm" | "cancel") {
    setBusy(kind);
    setError(null);
    try {
      if (kind === "confirm") {
        await endpoints.confirmBooking(booking.id);
      } else {
        await endpoints.cancelBooking(booking.id);
      }
      onChanged();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause : null);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="card p-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <StatusChip tone={TONE[booking.status] ?? "neutral"}>
              {LABEL[booking.status] ?? booking.status}
            </StatusChip>
            <span className="font-mono text-caption tabular text-ink-muted">
              {booking.reference}
            </span>
          </div>
          <p className="mt-2 font-display text-xl text-ink">{booking.request_title}</p>
          <p className="mt-0.5 text-sm text-ink-muted">
            {longDate(booking.event_date)} · {booking.headcount ?? "—"} guests ·{" "}
            {booking.payment_method === "card" ? "card" : "invoice"}
          </p>
          {booking.po_number ? (
            <p className="mt-1 text-caption text-ink-muted">PO {booking.po_number}</p>
          ) : null}
          {booking.dietary ? (
            <p className="mt-1 text-caption text-ink-muted">Dietary: {booking.dietary}</p>
          ) : null}
          {booking.on_the_day_contact ? (
            <p className="mt-1 text-caption text-ink-muted">
              On the day: {booking.on_the_day_contact}
            </p>
          ) : null}
        </div>

        <div className="text-right">
          <p className="font-mono text-2xl tabular text-ink">{money(booking.total_pence)}</p>
          <p className="text-caption text-ink-muted">
            {money(booking.deposit_pence)} deposit
          </p>
          <p className="mt-1 text-caption text-ink-muted">
            requested {relativeTime(booking.created_at)}
          </p>
        </div>
      </div>

      {error ? (
        <div className="mt-3">
          <Alert tone="danger" title={error.message} />
        </div>
      ) : null}

      {actionable ? (
        <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
          <Button
            variant="ghost"
            onClick={() => act("cancel")}
            loading={busy === "cancel"}
            disabled={busy !== null}
          >
            Decline
          </Button>
          <Button onClick={() => act("confirm")} loading={busy === "confirm"} disabled={busy !== null}>
            Confirm booking
          </Button>
        </div>
      ) : booking.status === "confirmed" ? (
        <div className="mt-4 flex justify-end border-t border-line pt-4">
          <button
            type="button"
            className="text-sm text-ink-muted hover:text-danger"
            onClick={() => act("cancel")}
            disabled={busy !== null}
          >
            {busy === "cancel" ? "Cancelling…" : "Cancel this booking"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
