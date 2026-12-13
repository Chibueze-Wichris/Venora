"""Content for the "what do you still need from me" document.

Kept as data so the HTML and PDF renderers cannot disagree, and so updating a
fact does not mean editing two layout files.

Facts verified in this session against the live project:
  Supabase project  rerfoapvypmwnhbqenqz  (eu-west-2)
  Vercel project    prj_h3fPQnhyAqoP2S8ggbc2OhYT3nzl  ("venora")
                    Not "venora-api" (prj_IRbX469VieFLABn9rRrUzuTAYfIl),
                    a second project on the same team with its own
                    variables; secrets set there do not reach the site.
  Domain            https://venora-brown.vercel.app
  Signing           legacy HS256 - the auth schema has no signing_keys table,
                    so the legacy JWT secret is still what signs sessions.
"""

STATUS_NOTE = (
    "Everything is built, deployed and linked. Two secrets are still missing, and both "
    "have to come from you. Until they are set, the site loads and public pages work, but "
    "venue data cannot load and sign-in cannot be verified - both say so on screen rather "
    "than failing silently."
)

_DB_STEPS = [
    "Supabase dashboard → project <b>venora</b> (ref <code>rerfoapvypmwnhbqenqz</code>)",
    "Green <b>Connect</b> button at the top of the page",
    (
        "Choose <b>Connection string</b> → <b>Transaction pooler</b> "
        "(the tile may read <i>Shared pooler, transaction mode</i>)"
    ),
    "Press <b>Copy</b>",
    (
        "The string contains the literal text <code>[YOUR-DATABASE-PASSWORD]</code>. "
        "Replace it with your real database password - <b>Supabase does not fill it in "
        "for you</b>."
    ),
    (
        "If you no longer have that password: <b>Reset database password</b> in the same "
        "Connect dialog, then use the new one. This breaks any other tool already using "
        "the old password."
    ),
]

_JWT_STEPS = [
    "Supabase dashboard → project → <b>Project Settings</b> (gear icon)",
    "<b>JWT Keys</b> - the page URL is <code>/settings/jwt</code>",
    (
        "Find <b>JWT Secret</b> (older dashboards: <i>API → JWT Settings</i>) and click "
        "<b>Reveal</b>, then copy the whole value"
    ),
]

_DB_NOTE = (
    "Two things about the string are worth knowing. The username must read "
    "<code>postgres.&lt;project-ref&gt;</code> - plain <code>postgres</code> is only valid on the "
    "direct connection, and on the pooler it means there is no tenant to route to. And the "
    "password must replace the literal <code>[YOUR-PASSWORD]</code> placeholder: the dashboard "
    "copies the placeholder, never the real password, and the pooler rejects the placeholder "
    "with the same message a wrong password gives."
)

_PASSWORD_NOTE = (
    "A rejected password is the same error whether it is wrong, masked, truncated, or has an "
    "unencoded special character in it. In order of likelihood: (1) the placeholder was left "
    "in place; (2) the password was typed from memory rather than copied - the dashboard only "
    "shows it once, at creation, so reset it to get a value you can see; (3) it contains "
    "<code>@ : / ? # &amp;</code> and was not percent-encoded; (4) a trailing space or newline "
    "came along with the paste. Resetting the password fixes (2) but breaks anything still "
    "using the old one."
)

_JWT_CAUTION = (
    "On this page, do <b>not</b> press <b>Migrate JWT secret</b> or <b>Rotate keys</b>. "
    "Either one switches the project to a new signing key, and this API verifies HS256 "
    "against this one secret - every sign-in would break with no obvious error. Just copy "
    "the secret. Supabase also says the private key becomes unextractable afterwards."
)

_VERCEL_ENV = (
    "Vercel → project <b>venora</b> (not <b>venora-api</b>) → Settings → "
    "Environment Variables"
)

_DB_BLANK_NOTE = (
    "If the variable is listed in the dashboard but the API still reports "
    "<code>database_url_source: \"fallback\"</code>, the value was saved blank or the "
    "deployment predates it - re-enter the string and redeploy."
)

ROWS = [
    {
        "key": "SUPABASE_DB_URL",
        "what": "Postgres connection string through the pooler (port 6543, transaction mode)",
        "where": _DB_STEPS,
        "env": _VERCEL_ENV,
        "reaches": ("<b>Both</b> services (web and api) - one project holds both, so its "
                    "variables are project-wide. This is true of <b>venora</b>, not of "
                    "<b>venora-api</b>."),
        "targets": "Production + Preview",
        "type": "Sensitive",
        "effect": (
            "Without it nothing can read the database: venue pages show the empty state "
            "and the API answers <code>503 database_unavailable</code>."
        ),
        "caution": None,
        "note": _DB_NOTE + " " + _PASSWORD_NOTE + " " + _DB_BLANK_NOTE,
    },
    {
        "key": "SUPABASE_JWT_SECRET",
        "what": "The project's legacy JWT secret - this project still signs sessions HS256",
        "where": _JWT_STEPS,
        "env": _VERCEL_ENV,
        "reaches": ("<b>Both</b> services (web and api) - one project holds both, so its "
                    "variables are project-wide. This is true of <b>venora</b>, not of "
                    "<b>venora-api</b>."),
        "targets": "Production + Preview",
        "type": "Sensitive",
        "effect": (
            "Without it, signed-in requests answer <code>503 auth_not_configured</code> and "
            "keep your session (a 401 would have signed everyone out). Public pages already "
            "work."
        ),
        "caution": _JWT_CAUTION,
        "note": (
            "About 40 characters long. Paste it whole - a truncated value fails to verify "
            "even though the variable exists."
        ),
    },
]

# Variables that exist but are wrong or inert. Not blockers; quietly harmful.
CLEANUP = [
    {
        "key": "SUPABASE_SECRET_KEY",
        "problem": "Exists as <b>Sensitive</b> with an <b>empty value</b>. Nothing reads it.",
        "action": "Delete",
    },
    {
        "key": "VENORA_SESSION_SECRET",
        "problem": "Exists as <b>Sensitive</b> with an <b>empty value</b>. Nothing reads it.",
        "action": "Delete",
    },
]

ALREADY = [
    ("NEXT_PUBLIC_SUPABASE_URL", "https://rerfoapvypmwnhbqenqz.supabase.co", "Plain"),
    ("NEXT_PUBLIC_SUPABASE_ANON_KEY", "the legacy anon key (a public JWT)", "Plain"),
    ("SUPABASE_URL", "same project URL, for the API", "Plain"),
    ("VENORA_AUTH_MODE", "jwt", "Plain"),
    ("NEXT_PUBLIC_VENORA_AUTH_MODE", "prod", "Plain"),
    ("VENORA_ADMIN_EMAILS", "ops@venora.co.uk", "Plain"),
    ("VENORA_DB_POOL_SIZE", "2", "Plain"),
    ("VENORA_STORE", "supabase", "Plain"),
    ("VENORA_SEED", "demo", "Plain"),
]

DEMO = [
    ("Claire Bennett", "claire.bennett@midlandsadvisory.co.uk", "buyer", "/dashboard"),
    ("Tom Harding", "tom.harding@watersideleicester.co.uk", "venue manager", "/console"),
    ("Venora Ops", "ops@venora.co.uk", "admin", "/admin"),
]
DEMO_PASSWORD = "Venora!Demo2026"

VERCEL_STEPS = [
    (
        "Open <code>vercel.com</code> → team <b>wichriswealth-1859</b> → project "
        "<b>venora</b>. There is also a project called <b>venora-api</b> on this "
        "team - it does not serve the site, and secrets added to it are ignored."
    ),
    "Go to <b>Settings</b> → <b>Environment Variables</b>",
    "Click <b>Add Another</b> (empty state: <b>Create New</b>)",
    "Paste the <b>Key</b> exactly: upper case, underscores, no spaces",
    "Paste the <b>Value</b> - no quotes around it, and nothing wrapped or truncated",
    "Tick <b>Production</b> and <b>Preview</b>; leave Development unticked",
    "Keep the type <b>Sensitive</b> for secrets; <b>Plain</b> for URLs and numbers",
    "Click <b>Save</b>, then <b>Deployments</b> → newest → <b>⋯</b> → <b>Redeploy</b>",
]

VENUE_LOGIN_NOTE = (
    "Venue login is not an environment variable. It is one row in "
    "<code>venora.venue_members</code>, joined to <code>profiles</code> by email. "
    "The seed creates exactly one: <b>tom.harding@watersideleicester.co.uk</b> on "
    "<b>Waterside Conference Centre</b>. The other four venues have no member, so "
    "no account can sign in as them and their enquiries cannot be answered until a "
    "row is added. A buyer account and a venue console are separate grants: the "
    "same person can hold both."
)

NOT_NEEDED = [
    (
        "SUPABASE_SECRET_KEY / service_role key",
        "The API talks to Postgres directly over asyncpg; it never calls the REST API.",
    ),
    (
        "VENORA_API_ORIGIN",
        (
            "Only used by local <code>next dev</code>. On Vercel, <code>vercel.json</code> "
            "already routes <code>/api/*</code> to the FastAPI service."
        ),
    ),
    (
        "A key without the NEXT_PUBLIC_ prefix",
        "The browser only reads <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>.",
    ),
    (
        "Supabase SMTP settings",
        (
            "Auto-confirm is on now, so sign-up does not need to send mail. Only relevant "
            "if you later want real confirmation emails."
        ),
    ),
    (
        "Any Vercel token or CLI login",
        "Deployment already runs through the connected GitHub app.",
    ),
]

HOW_TO_CHECK = [
    (
        "After the redeploy finishes, open "
        "<code>venora-brown.vercel.app/api/health</code> - it should return "
        "<code>{\"status\":\"ok\"}</code>."
    ),
    "Then open <code>/venues</code>. Real venues means the database URL worked.",
    (
        "Then sign in as <code>claire.bennett@midlandsadvisory.co.uk</code>. Reaching "
        "<code>/dashboard</code> means the JWT secret worked."
    ),
    (
        "If it still fails, send me the URL and what you saw. I can read the deployment "
        "log and tell you which of the two is still wrong."
    ),
]

CORRECTION = (
    "Correction to what I told you earlier: I said the Connect dialog copies the database "
    "password along with the string. It does not - it copies a placeholder that you have to "
    "replace. I checked this against Supabase's own documentation rather than leaving the "
    "wrong instruction in place."
)
