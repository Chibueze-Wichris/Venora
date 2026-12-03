# AGENTS.md — Venora operating protocol

This file is the binding operating protocol for agents (and humans) working in
this repository. Read it before touching code. It encodes *how* we work;
`docs/PLAN.md` encodes *what* we are building and in which order.

## 1. What Venora is

**Venora — Vendor Compliance Hub.** A single-workspace web app for
operations/procurement teams that need to know, at a glance, whether each
vendor is safe to pay: required documents on file (W-9, Certificate of
Insurance), insurance expiry countdowns, invoice history, and a human review
queue for anything extracted automatically.

The full product definition, scope decisions, and phase plan live in
[`docs/PLAN.md`](docs/PLAN.md). The final delivery report lives in
[`docs/FINAL-REPORT.md`](docs/FINAL-REPORT.md).

## 2. The protocol documents

Vendored in `docs/protocol/` — their vocabulary is **binding**:

| File | What it governs |
|---|---|
| `SKILL.md` | Deep-module vocabulary: **module, interface, implementation, depth, seam, adapter, leverage, locality**. Use these terms exactly; do not substitute "component/service/API/boundary". |
| `DEEPENING.md` | Dependency categories (in-process, local-substitutable, remote-but-owned, true-external), seam discipline (*one adapter = hypothetical seam, two = real*), and **replace-don't-layer** testing. |
| `DESIGN-IT-TWICE.md` | Before committing a non-trivial interface, sketch radically different candidates, compare on depth/locality/seam placement, and be opinionated. The condensed analysis for Venora's seams is recorded in `docs/PLAN.md` §5. |

Design references live in `docs/design/` (`stripe.design.md`,
`linear.design.md`, `airbnb.design.md`). Venora's UI speaks the
**Stripe-inspired** language; the other two are background reference only.

## 3. Commands

```bash
npm run dev        # dev server on 0.0.0.0:3000 (memory store + demo seed)
npm run build      # production build
npm start          # serve production build
npm run check      # THE GATE: tsc --noEmit && vitest run  (must pass before any commit)
npm run test       # vitest only
npm run typecheck  # tsc only
```

There is no linter configured for the MVP (see PLAN §8, "deliberate
omissions"); `tsc --noEmit` + vitest are the quality gate. CI runs the same
gate (`.github/workflows/ci.yml`).

## 4. Repository map

```
AGENTS.md               ← this protocol
docs/PLAN.md            ← product definition, design-it-twice, phases
docs/FINAL-REPORT.md    ← delivery report (written at the end)
docs/protocol/          ← binding methodology (SKILL/DEEPENING/DESIGN-IT-TWICE)
docs/design/            ← design-system references (Stripe primary)
supabase/migrations/    ← append-only SQL migrations (applied via connector)
src/core/               ← PURE domain logic. No I/O, no env, no framework.
src/server/             ← ports (seams), adapters, services, server actions
src/app/                ← Next.js App Router UI (RSC-first) + API routes
src/components/         ← presentational components (no data access)
```

Dependency rule (import direction): `app → server → core`. **`core` imports
nothing from `server` or `app`.** Violating this rule collapses the deepest
module in the repo into a shallow pass-through.

## 5. Architecture rules

1. **Deep modules behind small interfaces.** The two load-bearing modules are
   the compliance engine (`src/core/compliance.ts`) and the document service
   (`src/server/service.ts`). Keep their interfaces small; push behaviour
   inside. Run the deletion test before adding any new module: if deleting it
   would scatter complexity across callers, it earns its keep; if not, don't
   create it.
2. **Seams, not sprawl.** External dependencies cross a port exactly once:
   - `VenoraStore` (data) — adapters: Supabase (production), in-memory+JSON
     (dev/test). Two adapters ⇒ a real seam.
   - `FileStore` (documents) — adapters: Supabase Storage (production), local
     disk (dev/test).
   - `ExtractorPort` (extraction) — adapters: deterministic rules (in-process,
     always available), Gemini AI (true-external, opt-in via env), stubs in
     tests.
   Do not add a port for anything with a single adapter unless tests require
   the substitute (DEEPENING.md seam discipline).
3. **Categories decide testing** (DEEPENING.md):
   - in-process (core) → test directly through the interface, no mocks;
   - local-substitutable / true-external → test through the port with the
     substitute/mock adapter; production adapter stays thin.
4. **Interface is the test surface.** Tests assert observable outcomes through
   ports and public functions — never internal state. If an implementation
   refactor forces a test change, the test is wrong; delete or rewrite it
   (replace-don't-layer).
5. **Accept dependencies, return results.** Services take adapters via
   constructor injection; pure functions take inputs and return results
   instead of mutating.
6. **Server-side only data access.** Supabase credentials live only in server
   code (env vars read in `src/server/context.ts`). The browser never talks to
   Supabase. The MVP has no end-user auth; deployments are protected at the
   platform level (see PLAN §7). Do not expose the service key to any
   client bundle.

## 6. Design language (Stripe-inspired)

Token source: `docs/design/stripe.design.md`; Tailwind mapping in
`tailwind.config.ts`. Non-negotiables:

- **One voltage.** Indigo `#533afd` is the only filled-button color; one
  filled CTA per band. Pressed state `#2e2b8c`.
- **Thin display type.** Display tiers render at weight 300 with negative
  tracking (−1.4px @56px → −0.2px @20px). Never bump display above 400.
- **Tabular figures for money.** Every numeric/currency cell uses
  `.tnum` (`font-feature-settings: "tnum"`) + −0.42px tracking. `ss01` is on
  globally on `<body>`.
- **Pill buttons** (radius 9999, padding 8×16), **12px cards** with hairline
  `#e3e8ee` borders, canvas `#ffffff` / canvas-soft `#f6f9fc`, ink `#0d253d`
  (never pure black), cream band `#f5e9d4` as warm interlude.
- **Gradient mesh** on the dashboard hero: SVG blobs (cream/sherbet/lavender/
  indigo/ruby), blurred — never a flat CSS gradient.
- Dashboard semantic colors (good/warn/bad/mute) are the one documented
  extension; values in `tailwind.config.ts`. No other new accents.

## 7. Data & migration discipline

- Schema changes go in `supabase/migrations/NNNN_name.sql`, append-only.
  Migrations are applied to Supabase **through the connector**
  (`create_migration`), never by hand-editing the dashboard.
- Domain types in `src/core/types.ts` are the contract; adapters map
  snake_case rows ⇄ camelCase domain objects privately.
- Money is integer cents everywhere (`*Cents`). Dates are ISO-8601 strings at
  the port boundary.

## 8. Git & workflow

- Session branch: `arena/fe2c08a6-venora`. All work commits here; land on
  `main` only via pull request (`gh pr create` → `gh pr merge --merge`).
- Commit messages: imperative subject ≤ 72 chars; body explains *why*.
- `npm run check` must pass before every commit. No secrets in the repo, ever
  (`.env*` ignored; `.env.example` documents the matrix).
- Phases in PLAN.md are checked off **in the plan file** as they complete, so
  any agent can resume from the checkboxes.

## 9. Definition of done (per phase)

A phase is done when: its PLAN.md exit criteria hold, `npm run check` passes,
the commit is on the session branch, and any user-visible behaviour has a
demo path documented in the phase's notes. The build is done when PLAN.md
phases 0–6 are checked and `docs/FINAL-REPORT.md` exists with the deploy
URLs, test results, decisions, and known gaps.