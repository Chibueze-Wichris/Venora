# Venora

Vendor-compliance tracking for the paperwork that decides whether you can pay
a vendor: W-9s, certificates of insurance, invoices, and bank verification
letters. Upload a document, Venora extracts the fields that matter, and a
human confirms them in a review queue — nothing changes a vendor's status
without an explicit apply.

Every vendor sits in exactly one of four states, computed at read time and
never stored:

| State | Meaning |
|---|---|
| **Good standing** | W-9 confirmed, COI valid beyond the 30-day warn window |
| **COI expiring** | COI valid but expires within 30 days |
| **Action needed** | W-9 confirmed, but COI missing, unreadable, or expired |
| **Incomplete** | No confirmed W-9 yet — onboarding isn't finished |

## Stack

Next.js 15 (App Router, server actions) · TypeScript · Tailwind (Stripe-
inspired design tokens) · Supabase (Postgres + Storage) · Vercel · Vitest.
Optional Gemini extraction behind a port, with a deterministic rules
extractor as the floor.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000 — memory store + demo seed, no env needed
```

`npm run dev` boots against an in-memory store seeded with five vendors that
cover all four compliance states, so the whole loop is explorable with zero
configuration. Data persists to `.venora-data/` (gitignored).

The entry point is a marketing landing page (`/`). Sign-in is demo-mode: any
valid email plus a 6+ character password signs you in (HMAC-signed session
cookie, no provider). New accounts walk a four-step onboarding wizard
(`/onboarding`) that creates a real vendor and can attach a real document;
its progress is resumable because the step cursor lives in the signed
session.

| Route | What it is |
|---|---|
| `/` | Public landing page |
| `/login` | Sign-in / sign-out |
| `/onboarding` | Resumable four-step setup wizard |
| `/dashboard` | Vendor registry + status counts |
| `/vendors/new` · `/vendors/[id]` | Intake + detail (documents, compliance) |
| `/review` | Human review queue (apply / reject proposals) |

```bash
npm run check      # typecheck + full test suite (80 tests)
npm run build      # production build
npm run start      # serve the production build
```

## Production

Set these env vars (see `.env.example`):

| Var | Purpose |
|---|---|
| `VENORA_STORE` | `supabase` for production (default `memory`) |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_SECRET_KEY` | Server-side secret key — never shipped to a browser |
| `VENORA_SEED` | `off` in production (schema is seeded via SQL migration) |
| `VENORA_SESSION_SECRET` | HMAC key for session cookies — set a fresh random value; the dev fallback must not ship |
| `VENORA_AI_API_KEY` | Optional — enables Gemini extraction; rules remain the floor |
| `VENORA_AI_MODEL` | Optional — defaults to `gemini-2.5-flash` |

Schema lives in `supabase/migrations/`; apply with `supabase db push` or the
Supabase CLI/dashboard. RLS is enabled with zero policies: the anon role is
denied, and the secret key (the only credential the server holds) bypasses
RLS. Document bytes live in a private `vendor-documents` bucket, reachable
only through `GET /api/documents/[id]/file`.

## How it fits together

```
src/
  core/        pure domain — types, dates, money, compliance engine,
               extraction rules & normalizer, field specs. No I/O.
  server/      ports (VenoraStore, FileStore, ExtractorPort) + paired
               adapters (memory/local-disk ↔ Supabase), extractors
               (rules ↔ Gemini ↔ composite), DocumentService (the deep
               module: attach → propose → review → apply), seed, wiring.
  app/         App Router pages + thin server actions + file-stream route.
  components/  dashboard table, review cards, upload/intake forms, pills.
```

Imports flow `app → server → core`, never backwards. Money is integer cents
everywhere; dates are ISO strings compared as UTC day counts.

## Docs

- [`AGENTS.md`](AGENTS.md) — operating protocol (commands, architecture rules,
  design language, migration discipline, definition of done).
- [`docs/PLAN.md`](docs/PLAN.md) — the phased build plan, design-it-twice
  decisions, data model, and known gaps.
- [`docs/FINAL-REPORT.md`](docs/FINAL-REPORT.md) — what shipped, verification,
  decisions, and next steps.
- `docs/protocol/`, `docs/design/` — vendored methodology and design refs.

## Tests

80 Vitest tests across 11 suites cover the pure core (dates, money,
compliance matrix, extraction rules, similarity, normalizer), the session
token core (round-trip, tamper, expiry, redirect guards), the memory
store, the full `DocumentService` loop through stubbed ports, the AI
adapter against a mocked fetch, and the demo seed's dashboard invariants.

```bash
npm run check
```