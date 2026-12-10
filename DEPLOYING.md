# Deploying Venora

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

Set in the Vercel dashboard (Project → Settings → Environment Variables).

| Key | Value | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` | browser |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | publishable/anon key | **must be a value, not blank.** A `sensitive` empty variable compiles to `""`, which silently disables sign-in. The anon key is public by design: RLS protects the data, not the key. |
| `SUPABASE_URL` | same project URL | API, for token verification |
| `VENORA_AUTH_MODE` | `jwt` | `main.py` refuses to start with `dev` on a deployment |
| `VENORA_ADMIN_EMAILS` | `ops@venora.co.uk` | who may open `/admin` |
| `VENORA_DB_POOL_SIZE` | `2` | per function instance; the pooler budget is shared |
| `SUPABASE_DB_URL` | pooler URL | see below |

`SUPABASE_JWT_SECRET` is only needed by projects that still sign tokens with
HS256. Never set it to a guess: the API verifies signatures, and an invented
secret would 401 every request while looking configured.

## The database URL

Supabase → project → **Connect** gives the pooler string (port `6543`). Paste it
unchanged, including `?sslmode=require`: `app/config.py` strips the query
parameter (asyncpg takes TLS as an argument) and `app/db.py` infers TLS from a
`.supabase.co` / `.supabase.com` host.

Connections must go through the **pooler**: a serverless function opens its own
connections, and the pooler is the only place they can be shared. `db.py` already
sets `statement_cache_size=0`, which transaction-mode PgBouncer requires.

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
