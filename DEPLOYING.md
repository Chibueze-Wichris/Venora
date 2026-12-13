# Deploying Venora

> **There is more than one Vercel project on this team.** The deployment that
> serves `venora-brown.vercel.app` is the project named **`venora`**
> (`prj_h3fPQnhyAqoP2S8ggbc2OhYT3nzl`). A second project, **`venora-api`**
> (`prj_IRbX469VieFLABn9rRrUzuTAYfIl`, aliased `venora-api-neon.vercel.app`), also
> exists, has its own environment variables, and is **not** the one the browser
> talks to. A variable set in `venora-api` does nothing for the live site. Before
> adding a secret, check the project name in the dashboard header.

One Vercel project, two services, one domain:

```
                     https://<project>.vercel.app
                                 |
                    vercel.json rewrites (in order)
                    /            |            \ 
                /api/(.*)        |           /(.*)
                    |            |             |
        service "api"           (first match  service "web"
        api/  FastAPI            wins)         ./  Next.js
        entrypoint api/api/index.py
```

`Services` keeps the FastAPI app and the Next app in **one** project, one
deployment, one environment set and one origin, which is what the UI relies on:
the browser only ever calls `/api/*` on the page it is already on, so there is
no CORS and the session cookie is first-party. See the
[Services docs](https://vercel.com/docs/services) and
[routing reference](https://vercel.com/docs/services/routing).

## `vercel.json` files must contain no comments

Vercel validates both `vercel.json` files against its own schema. JSON has no
comment syntax, and a `"//"` key used as a stand-in for a comment is an invalid
additional property — the deploy fails with `should NOT have additional property
"//"` before anything is built.

`api/vercel.json` is therefore deliberately bare: a schema reference and the
function timeout, nothing else. Explanations belong here, not in the config.
The root `vercel.json` stays comment-free for the same reason.

## Why the API is mounted twice

A service rewrite forwards the **original** path: `GET /api/venues` reaches the
Python function as `/api/venues`, not `/venues`. FastAPI defines `/venues`, so a
naive wiring 404s every browser call.

`app/main.py` builds the application with `build_app(prefix)`:

- `""` — bare paths, used by `uvicorn app.main:app` and the test suite;
- `"/api"` — the shape Vercel forwards, built by `api/api/index.py`.

Both mount the same router objects, so there is still exactly one definition of
each route. `api/tests/test_api.py` asserts the two copies expose the same paths
and the same component schemas, and that the Vercel entrypoint imports and
answers. `lib/api/schema.d.ts` is generated from the bare copy; the schema
equality test is what keeps that honest.

## Environment variables

Set in the Vercel dashboard (Project → Settings → Environment Variables) — in
the **`venora`** project, not `venora-api`.

A `sensitive` variable saved with an empty value arrives at the function as
`""`. It is listed in the dashboard, so it looks configured while the API gets
nothing from it; this is how a secret can be "set" and still be missing. `/api/health`
reports `jwt_secret_configured` and `database_url_source` so the two states —
listed in the dashboard, actually loaded by the function — can be told apart
without reading the values back.

| Key | Value | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` | browser |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | publishable/anon key | **must be a value, not blank.** A `sensitive` empty variable compiles to `""`, which silently disables sign-in. The anon key is public by design: RLS protects the data, not the key. |
| `SUPABASE_URL` | same project URL | API, for token verification |
| `VENORA_AUTH_MODE` | `jwt` | `main.py` refuses to start with `dev` on a deployment |
| `VENORA_ADMIN_EMAILS` | `ops@venora.co.uk` | who may open `/admin` |
| `VENORA_DB_POOL_SIZE` | `2` | per function instance; the pooler budget is shared |
| `SUPABASE_DB_URL` | pooler URL | see below |
| `SUPABASE_JWT_SECRET` | legacy JWT secret | see below |

### `SUPABASE_JWT_SECRET` — the current gap

This project signs sessions with a **legacy HS256 shared secret**. Its Auth
version has no `auth.signing_keys` table, so it cannot be moved to asymmetric
(ES256/JWKS) signing and there is no public key to verify against. Verification
therefore needs the project's own secret:

> Supabase dashboard → Settings → API → JWT Settings → JWT Secret

Set it in Vercel as `SUPABASE_JWT_SECRET`, in the **`venora`** project. Until
it is set, `/api/*` is reachable and public reads work, but every signed-in
request returns `503 auth_not_configured` and says so on screen. That is
deliberate: a 401 would make the browser discard a perfectly good session.

Never set this to a guess. The API verifies signatures, and an invented value
looks configured while rejecting every real token — which is how the first
attempt at this went wrong.

`/api/health` settles this without reading the secret back: it reports
`jwt_secret_matches_anon_key`, computed by re-signing the public anon key's
header and payload with the configured secret. The anon key is a JWT signed with
the same secret, so a match proves the deployment can verify the tokens Supabase
issues to the browser. `false` means sign-in will appear to work and every
subsequent request will be rejected as an expired session.

## The database URL

Supabase → project → **Connect** gives the pooler string (port `6543`). Paste it
unchanged, including `?sslmode=require`: `app/config.py` strips the query
parameter (asyncpg takes TLS as an argument) and `app/db.py` infers TLS from a
`.supabase.co` / `.supabase.com` host.

Connections must go through the **pooler**: a serverless function opens its own
connections, and the pooler is the only place they can be shared. `db.py` already
sets `statement_cache_size=0`, which transaction-mode PgBouncer requires.

Two properties of the string matter, and `/api/health` reports both (plus the
password's length and whether it is percent-encoded - never the value):

- **The username is `postgres.<project-ref>`.** The shared pooler is
  multi-tenant and finds the project from the username. Plain `postgres` is
  valid only on the direct connection; against the pooler it means there is no
  tenant, which Supabase answers with `Tenant or user not found` rather than an
  authentication failure. If the error names the user, the tenant was resolved
  and the username was fine.
- **The password must replace the `[YOUR-PASSWORD]` placeholder.** The
  dashboard copies the placeholder, never the secret. A leftover placeholder is
  rejected with exactly the same `password authentication failed` message as a
  genuinely wrong password, which is why the length is reported.

Resetting the database password is the reliable way to recover a lost one, but
it invalidates the value in every environment that holds the old one.

## Who can see what: buyers and venues

Both roles sign in through the same Supabase Auth, and the API decides what they
see from one table.

**A buyer** is anyone who signs up. `POST /api/session` calls `ensure_profile`,
which creates the `venora.profiles` row (role `buyer`) on first visit, and a
trigger on `auth.users` does the same at signup. No setup is required, but a
buyer with no `business_id` gets an empty dashboard and `409 onboarding_required`
when sending a brief — so a profile row alone is not enough to run the loop.

**A venue manager** is decided by `venora.venue_members`, joined to `profiles` by
email (`venue_ops.member_venue`). One row grants that account access to exactly
one venue's console at `/console`, and to nothing else. Consequences worth
knowing before a demo:

- Seeding the demo creates **one** member: `tom.harding@watersideleicester.co.uk`
  on Waterside Conference Centre. The other four venues have no member at all, so
  nobody can sign in as them and their enquiries cannot be answered.
- A user can be both: the membership join is by email, so adding a row is enough
  to give an existing buyer account a venue console.
- `403 "This account is not a member of a venue"` is the whole failure mode. It
  is not a configuration error and no environment variable changes it.

Venues do not accept quotes; they *send* them. `PUT /api/console/enquiries/{id}/quote`
with `send: true` writes the `proposals` and `proposal_items` rows and moves the
enquiry to `quoted` and the brief to `quotes_in`. The buyer then accepts on
`/book/{quoteId}`, and the venue confirms the resulting booking.

## One definition of an actionable quote

Three screens report how many quotes a brief has. They used to each decide for
themselves, and disagreed: the quotes page counted `('sent','accepted')`, the
dashboard counted only `'sent'` *and* required the quote to still be in date, and
the brief list counted `enquiries.status = 'quoted'` rather than proposals at
all. A booked brief therefore showed "1 quoted" in its list entry and "0 quotes
ready" on the dashboard, for the same quote.

`repo/quotes.py::actionable_quote_filter` is now the single definition — a quote
in `('sent','accepted')` that is either accepted or still within `valid_until` —
and all three call it. If a fourth caller appears, use it rather than writing a
new predicate.

## Verifying a deployment from outside

`curl` from CI cannot reach `*.vercel.app` here (no egress), and Hobby's
Deployment Protection answers anonymous requests with a Vercel login page — so a
200 from a script would prove nothing anyway. The honest checks are:

1. `get_deployment` reports `READY` and its `services` array names `web`
   (nextjs) and `api` (fastapi, `entrypoint: api/index.py`), with
   `lambdaRuntimeStats` containing a `python` entry.
2. The build log shows `Running 2 builds across 2 install scopes` and an
   `api`-scoped `Installing required dependencies from pyproject.toml`.
3. Locally, the entrypoint Vercel imports answers the deployed shape:
   `uvicorn api.index:app --app-dir api` → `/api/health` 200, `/api/venues`
   200, `/venues` 404.

Anything a browser shows beyond that has to be looked at with a signed-in
browser session, which is what Deployment Protection is for.

## What to change to move off Hobby

The demo ships behind Deployment Protection on Hobby, which [does not permit
commercial use](https://vercel.com/docs/limits/fair-use-guidelines). Moving to
Pro is a settings change, not a rewrite:

1. Upgrade the team to Pro.
2. Project → Settings → Deployment Protection → turn off for the demo domain.
3. Optional: attach a custom domain and add it to Supabase → Authentication →
   URL Configuration (`site_url` and the redirect allow-list).
4. Rotate the demo passwords in `supabase/migrations/0004_auth_profiles_trigger.sql`
   before the site is publicly reachable.

## Local development

```bash
npm install
python -m venv api/.venv && api/.venv/bin/pip install -e 'api[dev]'

# terminal 1 — API on :8000, dev auth, no credentials needed
DATABASE_URL=postgresql://... VENORA_AUTH_MODE=dev \
  api/.venv/bin/uvicorn app.main:app --app-dir api --reload --port 8000

# terminal 2 — the web app proxies /api/* to :8000
npm run dev:web
```

`npm run dev` runs `vercel dev` instead, which starts both services *and* applies
the same rewrite rules the deployment uses. It is slower to start, so use it when
you are changing `vercel.json` or the API entrypoint, and `npm run dev:web` for
everyday UI work.
