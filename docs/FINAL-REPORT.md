# VENORA MVP — Final Report

**Date:** 2026-12-03 · **Branch:** `arena/fe2c08a6-venora` → PR #1 → `main` · **Status:** shipped

Venora is a vendor-compliance tracker: it holds vendor paperwork (W-9s,
certificates of insurance, invoices, bank verification letters), extracts the
fields that matter, and keeps every vendor in exactly one of four compliance
states. Nothing changes a vendor's status without a human applying it in the
review queue.

---

## 1. What shipped

### Product surface

| Route | What it does |
|---|---|
| `/` | Public landing page (Stripe marketing spec: mesh hero, four-state cream band, dark human-in-the-loop band) |
| `/login` | Demo-mode sign-in / sign-out (HMAC-signed session cookie, no provider) |
| `/onboarding` | Resumable four-step wizard — profile → first vendor → first document → done; step cursor lives in the signed session; steps call the real `DocumentService` |
| `/dashboard` | Four status tiles (counts per compliance state), vendor registry table (status, COI expiry, confirmed invoiced spend, open documents), confirmed-spend total |
| `/vendors/new` | Vendor intake (name, category, contact, notes) |
| `/vendors/[id]` | Compliance panel (status + human-readable reasons, COI expiry, invoice totals), document list with streaming downloads, upload form, confirmed-records ledger |
| `/review` | Review queue: every pending/review document with its latest proposal — editable fields, **Apply changes** / **Reject**, and a manual-entry escape hatch for scans machines cannot read |
| `/api/documents/[id]/file` | The only path to stored bytes: server-side lookup → streaming response. Storage is never public |

App routes are guarded by edge middleware (`src/middleware.ts`): no session →
`/login?next=…`; session without onboarding → `/onboarding`. Sessions are
`base64url(payload).base64url(HMAC-SHA256)` cookies signed with
`VENORA_SESSION_SECRET` (never-throws verification; open-redirect-safe
`next` handling).

### Compliance model (the product's brain)

A strict priority ladder, evaluated at read time by the pure
`computeCompliance` (never stored, so it can never go stale):

1. **Incomplete** — no confirmed W-9 record. Onboarding isn't finished.
2. **Action needed** — W-9 confirmed, but COI missing, unreadable, or expired.
3. **COI expiring** — COI valid but expires within `EXPIRY_WARN_DAYS = 30` (inclusive).
4. **Good standing** — W-9 confirmed and COI valid beyond the warn window.

Documents and extraction proposals never flip status on their own. The only
write that changes compliance is a human applying a review (PLAN §5.2 —
Candidate C, chosen over inline writes and a job queue).

### Extraction

Upload → text extraction (PDF via `unpdf`, plain text decoded) → extractor →
**proposal** (typed fields + confidence + review notes) → human confirms.

- **Rules extractor** (deterministic floor): per-docType parsers for W-9
  (business name, EIN, tax type), COI (insurer, policy, effective/expiration,
  limits), invoice (number, dates, totals incl. thousands-grouped money),
  bank letter (bank, last-4, routing). Emits notes like `name_mismatch:*`
  when the parsed issuer doesn't resemble the vendor.
- **AI extractor** (opt-in via `VENORA_AI_API_KEY`): Gemini
  `:generateContent` with `responseMimeType: application/json`, temperature
  0, 20s abort, code-fence-tolerant parsing; sends the text, or inline image
  data for scans. Every failure path returns null.
- **Composite**: AI first when configured, rules as the floor — the app never
  loses extraction because a model call failed.

### Infrastructure

- **Supabase** project `venora` (ref `rerfoapvypmwnhbqenqz`, eu-west-2, free
  tier): migration `0001_init` — 4 tables (`vendors`, `vendor_documents`,
  `extraction_proposals`, `compliance_records`), check constraints instead of
  enum types, FK cascades, 3 indexes, **RLS enabled with zero policies** (anon
  denied; the server-side secret key is the only credential and bypasses RLS).
  Private bucket `vendor-documents`. Demo seed: 5 vendors spanning all four
  statuses + 10 confirmed records, expiry dates relative to "now" so the
  dashboard never rots.
- **Vercel** project `venora` (`prj_h3fPQnhyAqoP2S8ggbc2OhYT3nzl`), deploying
  `main`, framework `nextjs`. Production deployment
  `dpl_5wZkS7kcyQ1ggF1G6JhkxG2QT5xv` — **READY** (built from merge commit
  `83c9c3a`, 46s build, only the known benign `unpdf` `import.meta` webpack
  warning). Live at
  **https://venora-wichriswealth-1859.vercel.app**. Env: `VENORA_STORE=supabase`,
  `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (sensitive, server-only),
  `VENORA_SEED=off`. Note: Hobby-plan deployments expire after 30 days of
  inactivity — redeploy from `main` if the URL goes dark.

## 2. Architecture

```
src/
  core/        pure domain — types, dates, money, compliance engine,
               extraction rules/normalizer/similarity, field specs.
               No I/O, no framework imports. 10 test suites live here too.
  server/      ports.ts (VenoraStore, FileStore, ExtractorPort) +
               paired adapters: MemoryStore/LocalFiles (dev, tests) and
               SupabaseStore/SupabaseFiles (prod); RulesExtractor,
               AiExtractor, CompositeExtractor; DocumentService (the deep
               module owning attach→propose→review→apply); seed; context
               (env-driven wiring); thin server actions.
  app/         Next.js App Router: pages, server actions wiring, one
               streaming API route. Components render from shared specs.
  components/  dashboard table, review cards, upload/intake forms, pills.
```

Import rule (AGENTS.md): `app → server → core`, never backwards. Every I/O
dependency crosses a port with two real adapters (DEEPENING.md: one adapter =
hypothetical, two = real). Money is integer cents everywhere; dates are ISO
strings compared as UTC day counts, never local-time arithmetic.

## 3. How to run

```bash
npm install
npm run dev        # memory store + demo seed on :3000 (no env needed)
npm run check      # tsc --noEmit && vitest run  (71 tests)
npm run build      # production build
```

Production env (`.env.example` documents all): `VENORA_STORE=supabase`,
`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `VENORA_SEED=off`; optional
`VENORA_AI_API_KEY` + `VENORA_AI_MODEL` (default `gemini-2.5-flash`) for AI
extraction. Memory mode persists to `.venora-data/` (gitignored; falls back
to the OS tmpdir on read-only filesystems).

## 4. Test results

- **80 vitest tests / 11 suites, green** (`npm run check`), across: dates,
  money, compliance status matrix, extraction rules per docType, malformed
  input, name similarity, normalizer, **session token core (round-trip,
  tamper, wrong secret, expiry, malformed, unicode, credential shape,
  redirect guards)**, memory store CRUD, DocumentService
  full loop (stub extractor proves the port contract), AI adapter (mocked
  fetch: parse, code fences, network failure, bad status, junk payload,
  inline image data), composite fallback, seed dashboard invariants.
- **Auth/onboarding flow verified end-to-end** against a running build
  (browser-emulated, 22/22 checks): guard redirects with `?next=` return
  paths, bad-credentials error, sign-in → onboarding bounce → full wizard →
  dashboard, wizard-created vendor + uploaded document reaching the review
  queue, signed-in `/login` bounce, sign-out re-gating, flagged re-login
  skipping the wizard.
- **Production build green**; all product routes server-rendered dynamic.
- **End-to-end smoke test** against a running production build: applied a COI
  review with edits → vendor flipped *Action needed → Good standing*; queued
  manual W-9 fields for an image-only scan → applied → *Good standing*;
  applied an invoice with an edited total (`4215.00` stored as `421500`
  cents); streamed a stored file back byte-identical with correct
  content-type/disposition; queue drained to "Queue is clear".

## 5. Decisions worth knowing (design-it-twice outcomes)

- **§5.1 store shape** — CRUD-shaped `VenoraStore` (Candidate B, bounded),
  not a generic repository (leaks schema) nor a query DSL (overkill).
- **§5.2 extraction** — synchronous extract-at-upload producing a *proposal*;
  compliance changes only via explicit human apply. Rejected inline writes
  (silent status flips) and a job queue (unjustified second adapter).
- **§5.3 compliance** — computed at read time by a pure function; a stored
  status column was documented as the speed hybrid, not taken.
- **Two real bugs found by tests, not review**: thousands-grouped money
  (`$1,000,000` parsed as `$1`) and a first-line issuer-name fallback that
  fabricated vendor names from arbitrary text. Both fixed with regression
  tests; the fallback now yields `null` instead of a lie.
- **NEXT_REDIRECT is thrown** — every success redirect sits outside
  try/catch in the server actions, or the control signal is swallowed and
  Next renders its error page. Documented in `actions.ts` and caught by the
  end-to-end smoke test.

## 6. Known gaps (post-MVP, tracked in PLAN §9)

- Single-workspace: no end-user auth, no teams/roles (RLS with zero policies
  is deliberate for the MVP; the secret key never leaves the server).
- Image-only scans need manual entry — no OCR/vision pipeline in the loop
  yet (the AI adapter can take inline images when a key is configured).
- No COI expiry notifications (email/webhook); statuses are pull-only.
- Memory-store mode is single-process; fine for dev, not for multi-instance.
- Invoice dedupe is name+number+total similarity only; no vendor-side
  invoice-number sequences yet.

## 7. Next steps

1. Wire `VENORA_AI_API_KEY` in Vercel to light up AI extraction for scans.
2. Add auth (Supabase Auth + RLS policies per workspace) when multi-user.
3. Expiry reminder emails via a scheduled route (Vercel Cron).
4. OCR pass for image scans (Gemini vision is already wired behind the port).