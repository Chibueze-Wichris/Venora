# Venora

The intelligent venue procurement and management platform. Corporate event
organisers brief an event once and collect real quotations from curated
Manchester venues; venue operators run their enquiries, quotes, customers and
bookings in the same product. Every enquiry, quotation and booking is captured
as a transaction record — the intelligence layer that improves supply and
demand understanding with each deal, concierge-first: manual facilitation now,
automation once the patterns are understood.

One connected platform, two sides:

| Side | What it does |
|---|---|
| **Marketplace** | Discover and compare curated venues by area, kind, headcount and budget; send your brief; collect quotes; accept and book |
| **Venue console** | Operators see their enquiry inbox, quote with price + inclusions + validity, and manage confirmed bookings |
| **Concierge queue** | The Venora team's view of the whole pipeline — supply, demand, open enquiries, confirmed GMV — plus curated supply onboarding |

The transaction ladder is explicit and enforced at the domain level:

```
Event brief ──▶ Enquiry ──▶ Quote ──▶ Booking
   sourcing      sent       quoted     confirmed
```

Accepting one quote books the event and politely declines the organiser's
other open quotes in the same transaction. Quote validity is computed at read
time — an expired quotation can never be accepted, with no cron and no stored
state to go stale.

## Stack

Next.js 15 (App Router, server actions) · TypeScript · Tailwind (Stripe-
inspired design tokens) · Supabase (Postgres) · Vercel · Vitest.

No paid dependencies. Demo-mode auth is an HMAC-signed session cookie (any
valid-shaped credential signs in); swapping in Supabase Auth later means
replacing two server actions and the middleware's verify call.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000 — memory store + demo seed, no env needed
```

`npm run dev` boots against an in-memory store seeded with nine curated
Manchester venues spanning all six kinds (hotel, conference centre,
restaurant, coworking, gallery, warehouse) plus one worked transaction
story, so the whole loop is explorable with zero configuration. Data
persists to `.venora-data/marketplace.json` (gitignored).

Set `VENORA_STORE=supabase` to run against Postgres instead (migration
`0002_marketplace.sql`); `VENORA_SEED=off` disables seeding.

## The loop

1. **Sign in** (`/login`) — demo mode: any valid email + 6-char password, or
   peek a seeded demo workspace in one click (organiser / venue / concierge).
2. **Onboard** (`/onboarding`) — resumable three-step wizard: profile →
   first event brief → done. The step cursor lives in the signed session
   token, so a refresh never loses place.
3. **Browse** (`/venues`) — filter by area, kind, headcount, budget; sort by
   name, day rate or capacity. Curated supply: placeholder editorial
   photography per venue kind until real supply photos land; typographic
   body, the day rate as the loudest figure.
4. **Brief venues** — pick a venue, attach an event brief, send the enquiry.
   Duplicates are rejected; past events and oversubscribed venues too.
5. **Quote** (`/console`) — the venue replies with price, inclusions and a
   validity window.
6. **Accept & book** (`/events/[id]`) — accepting books the event, confirms
   the booking, and declines the sibling quotes. Cancelling is an
   operator-side operation.
7. **Watch the pipeline** (`/dashboard`, `/admin`) — the organiser sees open
   quotes and confirmed bookings; the concierge sees GMV and the full queue.

## Money & dates

All money is integer pence, displayed as GBP (`£1,234.56`). All date
comparisons take `today` as an explicit parameter — nothing reads the clock
inside domain logic, so the test suite is deterministic.

## Routes

| Route | Access | Purpose |
|---|---|---|
| `/` | public | Marketing landing |
| `/venues`, `/venues/[id]` | public | Marketplace directory + venue detail |
| `/login` | public | Demo sign-in |
| `/onboarding` | session | Resumable setup wizard |
| `/dashboard` | organiser | Events, open quotes, bookings |
| `/events`, `/events/new`, `/events/[id]` | organiser | Brief creation + quote decisions |
| `/console` | venue operator | Enquiry inbox, quoting, bookings |
| `/admin` | concierge | Pipeline queue + curated supply form |

One edge middleware guards every session route; the marketplace and landing
stay public. In demo (memory) mode any signed-in user acts as concierge; in
production `VENORA_CONCIERGE_EMAILS` and each venue's `operatorEmail` gate
the console and queue.

### Landing redesign (PLAN §13)

The landing opens with editorial photography and puts the two sides —
organisers vs venue operators — first: image-topped persona cards
(`#organisers`, `#venues`), two-track how-it-works, photographed supply
cards, and an FAQ. Photography lives in `public/landing/`; kind photos in
`public/venues/` are reused via `venueImageFor`.

### Navigation & onboarding (PLAN §12)

The signed-in nav groups by job — **Marketplace · My events · Venue console ·
Concierge queue** — with role-aware items, a visible current-location state,
and utilities pinned right. Logged-out visitors get persona routing
("For organisers" / "For venues") into the landing's dual-side section.
Demo (peek) sessions carry a labelled banner with a one-click exit, and the
dashboard opens with a self-retiring first-booking checklist.

## Commands

```bash
npm run check      # tsc --noEmit && vitest run
npm run build      # production build
npm run start      # next start -H 0.0.0.0 -p 3000
```

## Docs

- `docs/PLAN.md` — the build plan; **§11 documents the venue-platform pivot**
  (what was retired, what replaced it, and why).
- `docs/FINAL-REPORT.md` — shipped-state report.
- `docs/design/` — Stripe / Linear / Airbnb style guides the UI follows;
  `AGENTS.md` §6 binds the design language.