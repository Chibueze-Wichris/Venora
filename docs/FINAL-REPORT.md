# VENORA — Final Report

**Date:** 2026-12-03 · **Branch:** `arena/fe2c08a6-venora` · **Status:** shipped

Venora is the intelligent venue procurement and management platform. Corporate
event organisers brief an event once and collect real quotations from curated
Manchester venues; venue operators run enquiries, quotations, customers and
bookings in the same product. Every transaction is captured as a record —
the intelligence layer that improves understanding of supply and demand with
each deal. Concierge-first: the first bookings are facilitated manually, and
recurring processes are automated only once they're understood.

The platform replaces the earlier vendor-compliance MVP. That domain is fully
retired (§7); migration `0001_init.sql` is untouched and its tables unused.

---

## 1. What shipped

### Product surface

| Route | Access | What it does |
|---|---|---|
| `/` | public | Marketing landing — mesh hero, how-it-works, six-kinds supply grid, navy thesis band |
| `/venues` | public | Marketplace directory: filter by area, kind, headcount, budget; sort by name, day rate, capacity |
| `/venues/[id]` | public | Venue detail + sticky enquiry rail (Airbnb reservation-card pattern) |
| `/login` | public | Demo sign-in: any valid email + 6-char password; name/company optional |
| `/onboarding` | session | Resumable three-step wizard — profile → first event brief → done |
| `/dashboard` | organiser | Stat tiles, quotes awaiting decision, confirmed bookings |
| `/events`, `/events/new` | organiser | Event briefs list + brief creation |
| `/events/[id]` | organiser | Enquiry pipeline, quote review, **Accept & book** / decline / withdraw |
| `/console` | venue operator | Enquiry inbox, quote form (price + inclusions + validity), bookings, cancel |
| `/admin` | concierge | Pipeline queue — supply, demand, open enquiries, confirmed GMV — plus add-venue form |

One edge middleware (`src/middleware.ts`) guards every session route; the
landing and marketplace stay public. Sessions are
`base64url(payload).base64url(HMAC-SHA256)` cookies signed with
`VENORA_SESSION_SECRET`, verified with a never-throws function, with
open-redirect-safe `next` handling.

### The transaction ladder (the product's brain)

```
Event brief ──▶ Enquiry ──▶ Quote ──▶ Booking
   sourcing      sent       quoted     confirmed
```

`src/core/booking.ts` owns the state machine as pure functions:

- `ENQUIRY_TRANSITIONS` — `sent → [quoted, declined, withdrawn]`,
  `quoted → [booked, declined, withdrawn]`, `booked → [declined]`;
  `declined`/`withdrawn` are terminal.
- `effectiveQuoteStatus(quote, today)` — expiry computed **at read time**,
  never stored. An expired quotation can never be accepted, with no cron job
  and no stale state.
- `canSubmitEnquiry({event, venue, existing, today})` — rejects duplicates
  (an existing `sent`/`quoted`/`booked` enquiry for the same venue), past
  events, ended events, and venues that can't hold the headcount.
- `canAcceptQuote` — the only path to a booking.

`VenueService.acceptQuote` is one transaction: the quote is accepted, the
booking confirmed, the event awarded, and the organiser's sibling quotes
politically declined — so a winner is never left competing with itself.

### Domain and money

Five entities (`src/core/types.ts`): `Venue`, `EventBrief`, `Enquiry`, `Quote`,
`Booking`. All money is integer **pence** displayed as GBP; every date
comparison takes `today` as an explicit parameter, so no domain logic reads
the clock and tests are deterministic.

### Infrastructure

`MarketplaceStore` port with two adapters: `MemoryMarketplaceStore` (five maps,
JSON snapshot at `.venora-data/marketplace.json`, corrupt-file → clean,
`reset()`) and `SupabaseMarketplaceStore` (snake_case row ⇄ domain mappers).
`getApp()` memoises the wiring and seeds when `listVenues()` is empty
(`VENORA_SEED=off` disables it). Migration `0002_marketplace.sql` adds the five
tables with status check constraints, FK indexes, RLS enabled and zero
policies — only the server-side secret key can read or write, same posture as
`0001`.

Seed data: nine curated Manchester venues spanning all six kinds (hotel,
conference centre, restaurant, coworking, gallery, warehouse) plus one worked
transaction story, so every screen is explorable with zero configuration.

---

## 2. Architecture

```
core/     pure domain — entities, ladder, filters, money, dates  (no I/O)
server/   VenueService + ServiceError(code) — the only write path
          ports.ts → memory-store | supabase-store
          context.ts (wiring + seed), roles.ts, session*.ts, *-actions.ts
app/      routes; components/ — server components + plain form actions
```

Three rules hold the design together:

1. **Services own writes.** No route touches a store directly; every mutation
   goes through `VenueService`, which throws `ServiceError(code)`.
2. **Error codes are the UI contract.** `query-banner.tsx` maps each code to
   a message and tone, so guards surface as banners rather than exceptions.
3. **Read-time computation.** Quote expiry and every aggregate (dashboard
   tiles, console inbox, GMV) are derived per request, never stored.

Server actions are all-async modules exporting only async functions, with
`redirect()` always outside `try/catch` (it throws the `NEXT_REDIRECT`
control signal).

---

## 3. How to run

```bash
npm install
npm run dev        # memory store + demo seed, no env needed
npm run check      # tsc --noEmit && vitest run
npm run build && npm run start
```

Production env: `VENORA_SESSION_SECRET`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`,
`VENORA_STORE=supabase`, optional `VENORA_SEED=off`,
`VENORA_CONCIERGE_EMAILS`.

Roles: in demo (memory) mode any signed-in user acts as concierge, so the
console and queue are explorable without setup. In production
`VENORA_CONCIERGE_EMAILS` gates `/admin`, and each venue's `operatorEmail`
gates `/console`.

---

## 4. Test results

`npm run check` → **70 tests, 8 files, all passing**; `tsc --noEmit` clean;
production build clean across 11 routes.

| Suite | Covers |
|---|---|
| `booking.test.ts` | every transition, terminal states, expiry-at-read-time, accept guards |
| `venues.test.ts` | filtering (incl. non-live hiding), sorting, headcount fit, kind counts |
| `money.test.ts` / `dates.test.ts` | pence parsing/formatting, date arithmetic |
| `service.test.ts` | full ladder plus every guard code; the three read-optimised views |
| `memory-store.test.ts` | five-entity round-trips, filter scoping, disk persist/reload, corrupt snapshot |
| `seed.test.ts` | every-kind coverage, transaction story, idempotence |
| `session.test.ts` | sign/verify, never-throws, `next` sanitising |

Plus a 27-check end-to-end flow test against the running server that drives
the **real rendered forms** — sign-in → onboarding → brief → enquiry → quote →
accept → booking → admin queue → duplicate rejection. All pass.

---

## 5. Decisions worth knowing

- **Expiry computed, never stored.** A cron-driven "expire quotes" job would
  need infrastructure and could still leave a stale row readable. Computing
  validity at read time removes the failure mode entirely.
- **`sent → declined` is a real transition.** Awarding an event must close
  untouched sibling enquiries, not just quoted ones. The test caught the
  missing edge; the transition table was fixed rather than the assertion.
- **Curated supply, placeholder photography.** Supply is concierge-onboarded;
  each venue kind carries one editorial placeholder image until real supply
  photos land, and the typographic card body keeps the day rate the loudest
  figure.
- **Concierge before automation.** `/admin` is manual tooling over real
  records. Automating a process nobody has run by hand yet would encode the
  wrong pattern.
- **Demo auth, real seam.** Signed-cookie auth keeps the budget at $0 and the
  code honest; replacing it means two actions and one middleware call.
- **Additive migration.** `0001` is never edited. The retired schema is simply
  unused, so the pivot is reversible without data loss.

---

## 6. Known gaps (tracked in PLAN §9 / §11)

1. **Payments** — bookings record an agreed price; no charge, invoice or
   payout path yet.
2. **Venue-side auth** — console access is gated by `operatorEmail`, but
   operators have no invitation flow; the concierge links them manually.
3. **Intelligence layer** — the transaction records exist; pattern analysis
   is currently manual reads of `/admin`. No model work in v1, by design.
4. **Availability** — no calendar/hold model; a venue can be quoted for a
   date it has already given. The concierge resolves collisions today.
5. **Supabase Auth + RLS policies** keyed to `auth.uid()`; multi-tenancy.
6. **Notifications** — enquiry/quote emails (Resend or SMTP) via Vercel cron.

---

## 7. What was retired

The vendor-compliance surface was removed, not deprecated: `src/core/extract/`
(rules, similarity, normalise), `compliance.ts` and its four-state machine,
`field-specs.ts`, the AI-extractor and file-parsing server modules, the
`vendors`/`review`/`api/documents` routes, and the vendor/review/upload
components. `supabase/migrations/0001_init.sql` and `seed.sql` are untouched.

See `docs/PLAN.md` §11 for the full pivot rationale and scope decisions.