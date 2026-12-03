# VENORA MVP — Build Plan

> **Provenance note.** The build prompt reached this session truncated — it
> named an "operating protocol" whose product spec never arrived (verified:
> empty repo, no Venora docs in Drive/GitHub/Supabase/Vercel). The operator
> confirmed proceeding with what was pasted. Therefore the product definition
> below is **agent-derived** from the available evidence: the operator's
> existing portfolio (FreightAudit — AI freight-invoice auditing; Contract-Soup
> — AI contract extraction), the attached operating-protocol skills
> (`docs/protocol/`), and the attached design references (`docs/design/`).
> Everything here is documented so it can be corrected in one place if the
> original intent differed.

## 1. Product definition

**Venora — Vendor Compliance Hub.** *"Know your vendors before you pay them."*

A single-workspace web app for operations/procurement teams. It answers one
question at a glance: **is this vendor safe to pay right now?**

Core loop:

1. **Register a vendor** (name, category, contact, notes).
2. **Attach documents** (W-9, Certificate of Insurance, invoice, bank letter)
   — uploaded files are stored and run through an extraction pipeline.
3. **Extraction proposes, humans dispose.** A deterministic rule extractor
   (or an optional AI extractor) pulls fields — EIN, COI expiry, insurer,
   invoice total — into a *proposal*. Nothing touches a vendor's compliance
   record until a human reviews and confirms it.
4. **Compliance is computed, never stored.** From confirmed records the engine
   derives each vendor's status: `good` / `expiring` (COI ≤ 30 days out) /
   `action_needed` (COI missing or expired) / `incomplete` (W-9 missing).

Why this shape: it is the natural third sibling of FreightAudit and
Contract-Soup (documents in → structured truth out → human confirms), it is
demo-able without any paid API key (rules extractor is deterministic and
offline), and every interesting dependency sits behind a seam that the
attached protocol (`docs/protocol/DEEPENING.md`) says to build as
ports-and-adapters.

### MVP scope

**In:** vendor registry; document vault with typed uploads (PDF/text);
rule-based extraction (W-9, COI, invoice, bank letter); review queue with
edit-before-confirm; computed compliance status + reasons; dashboard with
tabular-figure vendor table; demo seed data; Supabase production backend;
Vercel deployment; test suite at the interfaces.

**Out (documented next steps, §9):** end-user auth & multi-tenancy; OCR for
scanned images (AI adapter is the plug point); email expiry reminders;
payment integration; audit-log UI; CSV export.

### Success criteria

- [ ] `npm run check` passes (typecheck + full test suite).
- [ ] A user can register a vendor, upload a document, review extracted
      fields, confirm them, and watch the vendor's compliance status change.
- [ ] Dashboard shows correct statuses across all four states from seed data.
- [ ] Production deployment runs on Vercel against Supabase (migrations +
      storage bucket applied via connector).
- [ ] Live preview works in the sandbox on the memory store.

## 2. Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js 15 (App Router, RSC-first) + React 19 + TypeScript strict | Operator's established pattern; Vercel-native |
| Styling | Tailwind 3.4 with tokens from `docs/design/stripe.design.md` | Design protocol requires the Stripe-inspired language |
| Fonts | `@fontsource/inter` (300/400/500/600/700) | Söhne is proprietary; Inter is the spec's named substitute; bundles offline |
| PDF text | `unpdf` (lazy-loaded, server-side) | Serverless-friendly, no native deps |
| Data | Supabase Postgres via `@supabase/supabase-js` (server-only, secret key) | Operator's pattern; connector-managed |
| Files | Supabase Storage (prod) / local disk (dev) behind `FileStore` | Seam discipline |
| Tests | Vitest, node environment | Fast, zero-config with TS |
| AI extraction (optional) | Gemini via plain `fetch` when `VENORA_AI_API_KEY` is set | True-external dep ⇒ port + mock in tests |

**Deliberate omissions:** ESLint (the gate is `tsc --noEmit` + vitest;
revisit post-MVP), ORM/Drizzle (the store port is thin and Supabase-js is the
operator's existing path), auth (platform deployment protection covers the
MVP; §9 lists it first among next steps).

## 3. Repository layout

```
src/
  core/                      ← PURE. No I/O, no env, no framework imports.
    types.ts                 ← domain contract (Vendor, VendorDocument, …)
    compliance.ts            ← DEEP MODULE #1: computeCompliance()
    dates.ts                 ← date parsing/formatting utilities (pure)
    money.ts                 ← cents parsing/formatting (pure)
    extract/
      rules.ts               ← deterministic per-docType text parsers
      normalize.ts           ← raw fields → ExtractionProposal fields,
                               confidence, anomaly notes
      similarity.ts          ← name-match scoring (vendor ⇄ document)
  server/
    ports.ts                 ← THE SEAMS: VenoraStore, FileStore, ExtractorPort
    context.ts               ← env-driven adapter wiring (singleton)
    memory-store.ts          ← adapter: in-memory + JSON persistence (dev/test)
    supabase-store.ts        ← adapter: Supabase (production)
    local-files.ts           ← adapter: disk under .venora-data/ (dev/test)
    supabase-files.ts        ← adapter: Supabase Storage (production)
    ai-extractor.ts          ← adapter: Gemini (opt-in true-external)
    service.ts               ← DEEP MODULE #2: DocumentService
                               (attach → extract → propose → review → apply)
    seed.ts                  ← demo data through the ports
    actions.ts               ← 'use server' mutations (thin wrappers over service)
  app/                       ← UI (RSC reads; server actions write)
    layout.tsx page.tsx
    vendors/new/ vendors/[id]/
    review/
    api/documents/[id]/file/ ← private file streaming route
  components/                ← presentational (no data access)
supabase/migrations/         ← append-only SQL
docs/                        ← this plan, protocol, design refs, final report
```

Import direction is enforced by review: `app → server → core`, never upward.

## 4. Dependency categories (DEEPENING.md)

| Dependency | Category | Strategy |
|---|---|---|
| Compliance engine, rules extractors, date/money utils | **1. In-process** | Pure; tested directly through the interface. No adapter, no port. |
| Memory store, local file adapter | **2. Local-substitutable** | The dev/test substitutes *are* adapters behind the ports; used by the live sandbox preview and by tests. |
| Supabase Postgres + Storage | **3/4. Remote (owned account)** | Port at `VenoraStore`/`FileStore`; production adapter thin (row ⇄ domain mapping only); logic stays in core/service. Not directly reachable from the sandbox (network allowlist) — schema applied via connector; adapter exercised in production. |
| Gemini AI extraction | **4. True external** | `ExtractorPort`; AI adapter opt-in via env; tests inject a stub extractor and mock `fetch` for the AI adapter's parsing path. Rules adapter is the always-available fallback. |

## 5. Design It Twice (condensed)

Per `docs/protocol/DESIGN-IT-TWICE.md`, each load-bearing seam got radically
different candidate interfaces. Sub-agent spawning is unavailable in this
session, so the parallel exploration was done inline; conclusions below.

### 5.1 The data seam: what shape is `VenoraStore`?

**Problem space.** Callers: `DocumentService`, RSC pages, server actions.
Constraints: must serve two adapters (Supabase prod, memory dev/test) without
leaking SQL/REST into pages; must let the dashboard answer "vendors + status"
in one round trip per vendor at worst; MVP-scale (hundreds of vendors).
Dependency category 3/4 ⇒ port + two adapters is justified.

- **Candidate A — generic repository** (`get(table, filter)`, `insert`,
  `update`, `delete`). Minimal surface, but every caller re-assembles
  joins; the dashboard becomes N queries + client-side joins; the "interface"
  leaks the table schema. *Shallow: large caller burden, thin implementation.*
- **Candidate B — rich query methods** (`listVendorsWithCompliance()`,
  `listReviewQueue()`, …). One method per caller need; joins and filters
  live inside adapters; pages stay dumb. Risk: method count grows with UI
  features; Supabase and memory adapters can drift in semantics.
- **Candidate C — unit-of-work / query-object DSL.** Most flexible, least
  predictable; a third concept to learn; overkill at MVP scale.

**Recommendation: B, bounded.** CRUD-shaped methods for the four aggregates
(`Vendor`, `VendorDocument`, `ExtractionProposal`, `ComplianceRecord`) plus
exactly two read-optimised methods the UI cannot cheaply compose itself
(`reviewQueue`, `vendorOverview`). Deletion test passes: without the port,
row mapping and join logic reappear in every page.

### 5.2 The extraction seam: when does extraction happen, and who owns review?

- **Candidate A — inline at upload.** `attachDocument` extracts and writes
  records immediately. Simplest code path; but AI/rules output is
  *suggestion-grade* — writing it straight to compliance records means a
  misparsed expiry silently changes a vendor's status. Unacceptable for a
  trust product.
- **Candidate B — job queue.** Extraction as async jobs with retries,
  status polling, worker pool. Right for scale; a queue is a third
  infrastructure dependency and two adapters never justified it yet
  (seam discipline).
- **Candidate C — synchronous proposal + human review queue.** `attachDocument`
  runs the extractor inline (it is fast and deterministic), stores the result
  as a *proposal* with `confidence` and anomaly `notes`, and the document sits
  in `review` until confirmed or rejected. Compliance changes only via
  `applyReview`.

**Recommendation: C.** It keeps the human in the loop where trust is the
product, avoids infrastructure that has one justified adapter, and the
`ExtractorPort` seam is exactly where a job queue or AI provider would later
plug in without touching callers.

### 5.3 Compliance: stored column vs computed report?

- **Candidate A — store `status` on the vendor row**, updated on every write.
  Fast reads; two sources of truth; every mutation path must remember to
  recompute; "expiring" goes stale as time passes without writes.
- **Candidate B — compute from records at read time** (pure function of
  documents + confirmed records + `now`). No staleness, trivially testable,
  one source of truth. Cost: recompute per read — irrelevant at MVP scale.

**Recommendation: B.** `computeCompliance` is the repo's deepest module:
small interface (one function, one input, one report), all the status logic
behind it, tested as a matrix. This is also where "the interface is the test
surface" pays off hardest.

**Hybrid note.** If read volume ever matters, memoise `vendorOverview`
inside the Supabase adapter (Candidate A's speed, Candidate B's truth) —
the port's signature doesn't change, so the hybrid is a pure implementation
swap. That is the leverage this seam placement buys.

## 6. Data model (Supabase)

Four tables, no enum types (check constraints instead), money as integer
cents, timestamps timestamptz. RLS **enabled with zero policies** on all
tables: anon/authenticated are denied by default; the server-side secret key
bypasses RLS. Full SQL: `supabase/migrations/`.

- `vendors` — id, name, category, contact_email, notes, timestamps
- `vendor_documents` — id, vendor_id FK, doc_type (w9|coi|invoice|bank_letter|other),
  title, storage_path, content_type, size_bytes, status (pending|review|accepted|failed), timestamps
- `extraction_proposals` — id, document_id FK, source (rules|ai|manual),
  fields jsonb, confidence numeric, notes jsonb, applied_at
- `compliance_records` — id, vendor_id FK, kind (w9|coi|invoice|bank),
  value jsonb, document_id FK nullable, confirmed_at

Storage: private bucket `vendor-documents`; files streamed to the browser
only through `GET /api/documents/[id]/file` (server reads via FileStore).

## 7. Deployment & environment

| Where | What |
|---|---|
| Supabase (connector) | Project `venora` (eu-west-2, free plan); migrations via `create_migration`; bucket via SQL; secret API key created via connector |
| Vercel (connector) | Project `venora` linked to `Chibueze-Wichris/Venora`, framework nextjs, deploys from `main`; env: `VENORA_STORE=supabase`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (sensitive), optional `VENORA_AI_*` |
| Sandbox preview | `npm run dev` with `VENORA_STORE=memory` + demo seed on 0.0.0.0:3000 |

Auth posture for MVP: **none at the app layer.** The Supabase secret key
never leaves the server; Vercel deployment protection guards preview/production
URLs. Multi-tenancy + auth are the first post-MVP items (§9).

Branching: build lands on `main` via PR from the session branch
(`arena/fe2c08a6-venora`), per AGENTS.md §8.

## 8. Phases

Each phase lists exit criteria; checkboxes are updated **in this file** as
work completes (AGENTS.md §8). `npm run check` gates every phase.

- [x] **Phase 0 — Protocol & plan.** Vendor protocol/design docs; write
      `AGENTS.md` and this plan; scaffold repo config (package.json, tsconfig,
      tailwind tokens, vitest, gitignore, env example); kick off install.
      *Exit:* docs committed; `npm install` succeeds.
- [x] **Phase 1 — Foundation.** Next.js app boots: layout with Inter + global
      type tokens (ss01/tnum), mesh-SVG component, nav shell, placeholder
      dashboard route; `npm run build` passes.
      *Exit:* dev server serves the shell; build green. *(18aecdb)*
- [x] **Phase 2 — Core (pure).** `types.ts`, `dates.ts`, `money.ts`,
      `compliance.ts`, `extract/{rules,normalize,similarity}.ts` + vitest
      suites (status matrix; per-docType fixtures; malformed input).
      *Exit:* `npm run check` green with ≥ 30 meaningful assertions. *(8e9b36d —
      43 tests)*
- [x] **Phase 3 — Seams & services.** `ports.ts`; memory store + local files +
      Supabase store/files adapters; rules/AI/stub extractors; `DocumentService`
      (attach→propose→review→apply); `seed.ts`; interface-level tests
      (replace-don't-layer).
      *Exit:* service tests prove the full loop through the ports with stubs;
      AI adapter parse path tested against mocked fetch. *(fedc2e8 — 71 tests)*
- [x] **Phase 4 — Supabase production.** Create project via connector; apply
      migration; create bucket; seed vendors/records via SQL; create secret key.
      *Exit:* migrations listed; health check green; keys recorded in Vercel env
      (never in repo). *(project `venora`, ref `rerfoapvypmwnhbqenqz`; 0001_init
      applied; 5 vendors + 10 records seeded; private `vendor-documents` bucket;
      verified 0 RLS policies. Vercel env pending Phase 6.)*
- [x] **Phase 5 — UI.** Dashboard (summary cards + vendor table), vendor
      detail (compliance panel, documents, upload form), review queue
      (edit-and-confirm), new-vendor form, file streaming route; Stripe
      language throughout (single indigo voltage, thin display, tnum money).
      *Exit:* live sandbox preview demonstrates the full core loop on demo data;
      screenshots/notes in phase log. *(c434c6c — full loop smoke-tested against
      a production build: apply COI → vendor flips to Good standing; manual
      W-9 entry for image scan → Good standing; edited invoice total stored as
      cents; file streaming serves bytes; queue drains to "Queue is clear".)*
- [x] **Phase 6 — Land & deploy.** Push branch; PR → merge to `main`; create
      Vercel project + env vars; production deploy; verify via deployment state
      + build logs; smoke-test production URLs.
      *Exit:* production deployment READY; app serves against Supabase.
      *(PR #1 merged as `83c9c3a`; Vercel project `venora` + Supabase env vars;
      production deployment `dpl_5wZkS7kcyQ1ggF1G6JhkxG2QT5xv` READY from
      `main` — https://venora-wichriswealth-1859.vercel.app; build logs clean.)*
- [x] **Phase 7 — Final report.** `docs/FINAL-REPORT.md` (what shipped, how to
      run/deploy, test results, decisions incl. design-it-twice outcomes,
      known gaps, next steps); README rewrite; last commit + push.
      *Exit:* report committed; deliverables presented to the operator.

## 9. Known gaps & next steps (post-MVP)

1. **Auth & multi-tenancy** — Supabase Auth (email magic link), org membership,
   RLS policies keyed to `auth.uid()`; remove the single-workspace assumption.
2. **OCR / AI extraction on** — set `VENORA_AI_API_KEY`; the AI adapter
   (Gemini vision) is already wired behind `ExtractorPort`; needs a live-key
   smoke test (sandbox has no outbound route to the provider).
3. **Reminders** — scheduled expiry emails (Vercel cron → Resend/SMTP).
4. **Audit trail UI** — who confirmed what, when (data already recorded in
   `compliance_records.confirmed_at` + proposals).
5. **CSV export** of vendor status; **payments** hook (vendor payout blocking
   on `action_needed`).
6. **ESLint + CI hardening**, rate limiting on upload routes, file-type
   allowlist enforcement beyond content-type sniffing.

## 10. Risks

| Risk | Mitigation |
|---|---|
| Original build prompt differed from agent-derived definition | This plan documents every definition decision in one place (§1, §5); correcting course is a plan edit + targeted rework, not a rewrite |
| Sandbox cannot reach Supabase/Vercel networks | All prod interactions go through connectors; sandbox preview runs on the memory store by design |
| AI extraction unverifiable here | AI is opt-in behind a port; rules extractor is the tested default; mock-fetch test covers the AI parse path |
| Regex extraction misses real-world formats | Proposals carry `confidence` + anomaly `notes`; review queue is the safety net; add docType-specific rules incrementally |
| Free-tier Supabase pause (inactivity) | Project health checked at deploy time; pause/restore is one connector call |
---

## 11. The venue-platform pivot (2026-12-03)

The product was rebuilt from a vendor-compliance tracker into the **intelligent
venue procurement and management platform**: a marketplace where corporate
event organisers brief events and collect quotations, plus the SaaS console
venue operators use to run their enquiry inbox, quotes and bookings — one
connected platform, concierge-first, launching in Manchester.

### What was retired

The entire compliance surface was removed, not deprecated: `src/core/extract/`
(rules/similarity/normalize extractors), `compliance.ts` (the four-state
machine), `field-specs.ts`, the AI-extractor and file-parsing server modules,
the `vendors`/`review`/`api/documents` routes, and the vendor/review/upload
components. Migration `0001_init.sql` is untouched — applied migrations are
never edited — and its tables are simply unused.

### What replaced it

**Domain (`src/core/`)** — five entities and the ladder between them:
`Venue` (curated supply, six kinds, three capacities, integer-pence day rate) →
`EventBrief` (the organiser's ask: dates, headcount, budget, requirements) →
`Enquiry` → `Quote` (price, inclusions, validity window) → `Booking` (the
transaction snapshot: dates, headcount, agreed price). `booking.ts` owns the
state machine: `ENQUIRY_TRANSITIONS`, `effectiveQuoteStatus` (expiry computed
at read time — never stored, no cron), `canSubmitEnquiry` (duplicate guard),
`canAcceptQuote`. `venues.ts` owns filtering/sorting; `money.ts` is GBP pence.

**Server (`src/server/`)** — `VenueService` is the only write path, with a
`ServiceError(code)` vocabulary the UI maps to banners. Accepting a quote is
one transaction: booking confirmed, event awarded, sibling quotes declined.
`MemoryMarketplaceStore` (JSON snapshot at `.venora-data/marketplace.json`) and
`SupabaseMarketplaceStore` (snake_case row mappers) sit behind one `MarketplaceStore`
port. Seed data: nine Manchester venues across all six kinds plus a worked
transaction story.

**App (`src/app/`)** — public marketplace (`/venues`, `/venues/[id]` with a
sticky enquiry rail), organiser surface (`/dashboard`, `/events`,
`/events/new`, `/events/[id]` where quote decisions happen), venue console
(`/console` — enquiry inbox, quote form, bookings), concierge queue (`/admin`
— pipeline stats incl. confirmed GMV, supply/demand tables, add-venue form).
The onboarding wizard was re-pointed: profile → first event brief → done,
with the step cursor in the signed session token.

**Auth** — unchanged seam: HMAC-signed cookie, demo gate (any valid-shaped
credential), one edge middleware. New in production: `VENORA_CONCIERGE_EMAILS`
gates the queue; `venue.operatorEmail` gates the console.

### Migration `0002_marketplace.sql`

Additive: `venues`, `events`, `enquiries`, `quotes`, `bookings` — snake_case,
integer pence (`bigint`), ISO date columns, status check constraints, indexes
on every FK the read paths filter, RLS enabled with zero policies (same
posture as `0001`: only the server-side secret key can read or write).

### Verification

- 70 unit tests green (`npm run check`): core ladder/guards/money/dates,
  memory-store round-trips + disk persistence, seed coverage/idempotence,
  full service-ladder suite (every guard code), session signing.
- 27-check end-to-end flow test against the running server drives the real
  rendered forms: sign-in → onboarding → brief → enquiry → quote → accept →
  booking → admin queue → duplicate rejection. All pass.
- `tsc --noEmit` clean; production build clean; all 11 routes compile.

### Scope decisions kept

Demo-mode signed-cookie auth (not Supabase Auth); money as integer pence
displayed as GBP; concierge-first operations (the queue is manual tooling —
no automation until the transaction patterns are understood); budget under
US$1,000 (no paid dependencies); premium, sophisticated brand positioning
within the existing token vocabulary and contrast floor.

---

## 12. Navigation, dual-side landing & onboarding polish (2026-12-03)

Web-research pass on two-sided-marketplace messaging and SaaS wayfinding,
applied to the existing surface — **no pages were removed**.

### What the research said, and what changed

| Pattern found | Applied |
|---|---|
| One shared claim, then a section per side; persona labels must name a real role with a one-line value cue | Landing gains "Two sides, one platform": shared-mechanism intro + `#organisers` / `#venues` persona cards, each with a value line, three promises and one primary path |
| Group nav by job-to-be-done, 5–7 items, daily at top / admin last | Nav rebuilt around jobs: **Marketplace · My events · Venue console · Concierge queue** (route names gone) |
| Role-aware nav: hide what a role never uses; shared orientation otherwise | Console/queue items render per role (`operatesVenue` / `isConcierge`); demo mode shows all, production gates |
| Current location must always be visible | `NavLink` client component with `aria-current` + filled-pill active state on every item |
| Utilities separated from primary nav | Identity + sign out pinned right, primary CTA ("New event") beside them |
| Role-preview banner with one-click exit | Demo sessions (peek accounts in `demo-accounts.ts`) get a cream banner: "Demo workspace · Organiser — shared sample data" + sign-out-and-use-your-own-email |
| Logged-out persona routing | Nav gains "For organisers" / "For venues" → landing anchors |
| Self-retiring checklist beats a tour | Dashboard gains a first-booking checklist (brief → enquiry → accept), pure `firstBookingChecklist()` in `core/onboarding.ts` with tests; the card disappears when the booking exists |

### Verification

`npm run check` green (76 tests), flow + peek probes extended with nav
assertions (role-aware items, active state, preview banner).

## 13. Landing redesign — photography and two-sided structure

The nav pass (§12) made the landing *correct*; this pass makes it *convincing*.
The two sides — people hosting events vs people renting out spaces — are now
the first thing a visitor meets, carried by editorial photography
(`public/landing/{hero,organiser,venue,concierge}.jpg`, generated to one
style brief: 35mm editorial, natural light, slate/cream palette, no text).

Structure, top to bottom:

1. **Hero** — mesh band unchanged; the browser mockup is replaced by the hero
   photograph with the quotation card floating over it (the decision moment
   stays, now staged in a real room).
2. **Two sides, one platform** — moved up to sit directly under the hero.
   Image-topped persona cards (`#organisers`, `#venues` — the nav anchors):
   badge chip on the photo, a headline in that audience's own voice, three
   promises, one worked example with tnum figures, one primary path each.
3. **How it works** — the four shared steps became two three-step tracks
   (organiser journey / venue journey) plus a concierge band, so each reader
   sees *their* journey and the shared human mechanism.
4. **The supply** — the six kind cards now carry the six kind photographs
   (`venueImageFor`), plus a *Browse the marketplace* path in the header.
5. **FAQ** — five honest answers (open browsing, real quotes, how a booking
   closes, stale quotes, curation) before commitment.
6. **Closing CTA** — one path per side: *Post an event* / *I rent out a space*.

Navigation stayed easy: every section keeps an id, `scroll-mt-24` clears the
sticky header, and `scroll-behavior: smooth` is enabled under
`prefers-reduced-motion: no-preference` so anchor jumps glide.

## 14. Motion pass

Landing motion, Tailwind-native (keyframes in `tailwind.config.ts`, no
animation dependency):

- **Hero entrance stagger** — eyebrow → headline → copy → CTAs → photo,
  `motion-safe:animate-fade-up` with 90–420ms `animation-delay`s; the
  quotation card enters last (700ms) and then hovers on `animate-float`
  (6s, ±7px).
- **Living backdrop** — the mesh blob group drifts on `animate-mesh-drift`
  (24s, translate + 5% scale); the hero photograph breathes on
  `animate-ken-burns` (30s alternate, scale 1 → 1.05).
- **Scroll reveals** — `components/reveal.tsx`, a dependency-free wrapper:
  SSR markup is fully visible (no-JS and the HTML harnesses see
  everything); after hydration, below-the-fold blocks are hidden *before
  first paint* (`useLayoutEffect`) and fade/slide in once via
  IntersectionObserver, staggered with `delay` (persona cards 0/120ms,
  supply cards 90ms per column).
- **Hover depth** — persona-card and supply-card photographs scale 1.03
  inside their `overflow-hidden` frames, matching the marketplace card.
- **Reduced motion is a hard contract** — every animation is behind
  `motion-safe:`; `Reveal` never hides for `prefers-reduced-motion:
  reduce`; globals.css carries a `.ven-reveal` override as belt-and-braces.
