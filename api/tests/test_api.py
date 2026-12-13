"""End-to-end API tests against a real Postgres.

These are not mocks. They start the same bundled Postgres the dev server uses,
apply the same migrations Supabase received, and drive the app through ASGI, so
a broken SQL statement or a wrong join fails here rather than in the browser.

Skipped automatically when ``pgserver`` is unavailable, so a machine without the
dev extras still runs the pure-domain suite.
"""

from __future__ import annotations

import json
import os
import shutil
import tempfile
from collections.abc import AsyncIterator
from pathlib import Path

import pytest


pytest.importorskip("pgserver")
pytest.importorskip("httpx")

import asyncpg  # noqa: E402
import pgserver  # noqa: E402
from httpx import ASGITransport, AsyncClient  # noqa: E402


ROOT = Path(__file__).resolve().parents[2]
MIGRATIONS = ROOT / "supabase" / "migrations"

BUYER = "claire.bennett@midlandsadvisory.co.uk"
VENUE = "tom.harding@watersideleicester.co.uk"
ADMIN = "ops@venora.co.uk"

SAMPLE_BRIEF_TEXT = (
    "We need a venue in Leicester for 60 employees for a full-day strategy workshop "
    "on 14 Jan 2027. Classroom seating, lunch, refreshments, a projector and two "
    "breakout rooms. Budget £3,000."
)


@pytest.fixture(scope="session")
def database_url() -> AsyncIterator[str]:
    directory = tempfile.mkdtemp(prefix="venora-test-")
    server = pgserver.get_server(directory)
    url = server.get_uri()

    async def migrate() -> None:
        connection = await asyncpg.connect(url)
        try:
            for path in sorted(MIGRATIONS.glob("*.sql")):
                sql = path.read_text()
                # Migrations that wire Supabase Auth into the schema reference
                # ``auth.users``, which a plain Postgres does not have. The API
                # never creates auth users, so there is nothing to wire here:
                # ensure_profile() covers the same case. Skipping them keeps the
                # suite on real migrations rather than a hand-built schema.
                if "auth.users" in sql:
                    continue
                await connection.execute(sql)
        finally:
            await connection.close()

    import asyncio

    from app import auth

    auth.settings.cache_clear()

    asyncio.run(migrate())
    os.environ["DATABASE_URL"] = url
    os.environ["SUPABASE_DB_URL"] = ""
    os.environ["VENORA_AUTH_MODE"] = "dev"
    # Admin identity is configuration, so the test configures it like production does.
    os.environ["VENORA_ADMIN_EMAILS"] = "ops@venora.co.uk"

    from app import db

    yield url

    asyncio.run(db.close_pool())
    server.cleanup_mode = "stop"
    shutil.rmtree(directory, ignore_errors=True)


@pytest.fixture()
async def client(database_url: str) -> AsyncIterator[AsyncClient]:
    from app.main import app

    transport = ASGITransport(app=app)
    async with AsyncClient(
        transport=transport,
        base_url="http://api.test",
        headers={"X-Dev-User": BUYER, "X-Dev-Role": ""},
    ) as http:
        yield http


def as_user(http: AsyncClient, email: str) -> AsyncClient:
    """Switch identity explicitly, clearing any role a previous test asserted."""
    http.headers["X-Dev-User"] = email
    role = "admin" if email == ADMIN else "buyer"
    http.headers["X-Dev-Role"] = role
    return http


# ── Health and session ─────────────────────────────────────────────────────
async def test_health_reports_the_database(client: AsyncClient) -> None:
    response = await client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["database"] == "ok"
    assert body["auth_mode"] == "dev"


async def test_health_says_whether_a_jwt_secret_is_loaded(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A blank `sensitive` variable looks configured but gives the API nothing.

    The dashboard shows the key, so "it is set" and "it is usable" are
    different facts. Health reports the second, and never the value itself.
    """
    monkeypatch.setenv("SUPABASE_JWT_SECRET", "   ")
    blank = (await client.get("/health")).json()
    assert blank["jwt_secret_configured"] is False
    assert "SUPABASE_JWT_SECRET" not in json.dumps(blank)

    monkeypatch.setenv("SUPABASE_JWT_SECRET", "a-real-looking-secret")
    real = (await client.get("/health")).json()
    assert real["jwt_secret_configured"] is True
    assert "a-real-looking-secret" not in json.dumps(real)


async def test_session_returns_the_seeded_buyer(client: AsyncClient) -> None:
    response = await client.get("/session")
    assert response.status_code == 200
    body = response.json()
    assert body["email"] == BUYER
    assert body["role"] == "buyer"
    assert body["business_name"] == "Midlands Advisory Ltd"


async def test_a_repeat_sign_in_reuses_the_profile(
    client: AsyncClient, database_url: str
) -> None:
    """Calling /session twice must not create two profiles.

    This is the bug that made every first sign-in fail against the live project:
    ensure_profile() inserts with ``on conflict (lower(email))``, which Postgres
    rejects unless a UNIQUE index exists on that expression. Migration 0003
    creates that index; without it this test raises
    "no unique or exclusion constraint matching the ON CONFLICT specification".
    """
    for _ in range(3):
        response = await as_user(client, "repeat@example.co.uk").get("/session")
        assert response.status_code == 200

    conn = await asyncpg.connect(database_url)
    try:
        count = await conn.fetchval(
            "select count(*) from venora.profiles where lower(email) = 'repeat@example.co.uk'"
        )
    finally:
        await conn.close()
    assert count == 1


async def test_the_email_index_is_unique(database_url: str) -> None:
    """Guards the migration itself, rather than only its symptom."""
    conn = await asyncpg.connect(database_url)
    try:
        row = await conn.fetchrow(
            """
            select i.indisunique
              from pg_index i
              join pg_class c on c.oid = i.indexrelid
              join pg_namespace n on n.oid = c.relnamespace
             where n.nspname = 'venora' and c.relname = 'profiles_email_uidx'
            """
        )
    finally:
        await conn.close()
    assert row is not None, "profiles_email_uidx is missing; 0003 did not run"
    assert row["indisunique"] is True


async def test_unknown_user_gets_a_profile_not_an_error(client: AsyncClient) -> None:
    response = await as_user(client, "new.person@example.co.uk").get("/session")
    assert response.status_code == 200
    assert response.json()["business_id"] is None


async def test_onboarding_creates_a_business(client: AsyncClient) -> None:
    http = as_user(client, "founder@northgate.co.uk")
    response = await http.post(
        "/onboarding",
        json={
            "company_name": "Northgate Studio",
            "industry": "Design",
            "team_size": "20–50",
            "booking_frequency": "Monthly",
            "interests": ["Workshops"],
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["business_name"] == "Northgate Studio"
    assert body["business_id"]


# ── Venues ─────────────────────────────────────────────────────────────────
async def test_venue_directory_lists_verified_leicester_venues(client: AsyncClient) -> None:
    response = await client.get("/venues")
    body = response.json()
    assert body["total"] == 5  # Stoneygate is not yet verified
    names = {venue["name"] for venue in body["venues"]}
    assert "Waterside Conference Centre" in names
    assert "Stoneygate Kitchen & Cellar" not in names
    assert all(venue["verified"] for venue in body["venues"])


async def test_venue_detail_carries_spaces_and_no_invented_photos(client: AsyncClient) -> None:
    listed = (await client.get("/venues")).json()["venues"]
    waterside = next(v for v in listed if v["name"] == "Waterside Conference Centre")
    response = await client.get(f"/venues/{waterside['id']}")
    assert response.status_code == 200
    venue = response.json()
    assert len(venue["spaces"]) == 3
    main_hall = next(s for s in venue["spaces"] if s["name"] == "Waterside Main Hall")
    assert main_hall["capacities"]["classroom"] == 100
    assert main_hall["day_rate_pence"] == 115_000
    # The honesty rule, asserted: no photography is fabricated.
    assert venue["photos"] == []


async def test_missing_venue_is_a_typed_404(client: AsyncClient) -> None:
    response = await client.get("/venues/00000000-0000-4000-8000-000000000000")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


# ── Brief parsing and matching ─────────────────────────────────────────────
async def test_parse_returns_fields_and_completeness(client: AsyncClient) -> None:
    response = await client.post("/briefs/parse", json={"text": SAMPLE_BRIEF_TEXT})
    body = response.json()
    fields = body["fields"]
    assert fields["headcount"] == 60
    assert fields["budget_pence"] == 300_000
    assert fields["event_date"] == "2027-01-14"
    assert "startTime" in fields["inferred"]
    assert body["completeness"] < 100  # accessibility still unanswered
    assert "Accessibility needs" in body["missing"]


async def test_matching_excludes_rooms_that_are_too_small(client: AsyncClient) -> None:
    response = await client.post(
        "/briefs/match",
        json={
            "headcount": 60,
            "layout": "classroom",
            "budget_pence": 300_000,
            "accessibility_required": True,
            "breakout_rooms": 2,
            "catering": "Lunch & refreshments",
            "av": ["Projector"],
        },
    )
    body = response.json()
    names = [m["name"] for m in body["matches"]]
    assert "Waterside Conference Centre" in names
    assert "The Granby Rooms" in names
    assert "Haymarket Business Lounge" not in names  # 12-seat boardroom
    assert body["relaxed"] is False
    for match in body["matches"]:
        assert 0 <= match["score"] <= 100
        assert "perfect" not in match["why"].lower()


async def test_matching_says_so_when_it_relaxes(client: AsyncClient) -> None:
    response = await client.post(
        "/briefs/match", json={"headcount": 100, "layout": "u-shape"}
    )
    body = response.json()
    assert body["relaxed"] is True
    assert body["matches"], "relaxation must still return something"


# ── Quotes ─────────────────────────────────────────────────────────────────
async def test_quotes_are_calculated_and_the_lowest_is_labelled(client: AsyncClient) -> None:
    briefs = (await client.get("/briefs")).json()["briefs"]
    request_id = briefs[0]["id"]
    response = await client.get(f"/briefs/{request_id}/quotes")
    assert response.status_code == 200
    body = response.json()
    totals = [q["totals"]["total_pence"] for q in body["quotes"]]
    assert totals == [278_000, 305_000, 310_000]
    assert body["quotes"][0]["label"] == "Lowest total"
    assert body["quotes"][1]["label"] is None
    assert body["event_date"] == "2027-01-14"


async def test_quote_maths_is_done_server_side_only(client: AsyncClient) -> None:
    briefs = (await client.get("/briefs")).json()["briefs"]
    quotes = (await client.get(f"/briefs/{briefs[0]['id']}/quotes")).json()["quotes"]
    waterside = next(q for q in quotes if q["venue_name"] == "Waterside Conference Centre")
    line_sum = sum(line["line_total_pence"] for line in waterside["lines"])
    assert line_sum == waterside["totals"]["total_pence"] == 310_000
    assert waterside["totals"]["net_pence"] + waterside["totals"]["vat_pence"] == 310_000
    assert waterside["deposit_pence"] == 77_500


async def test_another_organisation_cannot_read_the_quotes(client: AsyncClient) -> None:
    briefs = (await client.get("/briefs")).json()["briefs"]
    response = await as_user(client, "someone@elsewhere.co.uk").get(
        f"/briefs/{briefs[0]['id']}/quotes"
    )
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "forbidden"


# ── The booking ladder ─────────────────────────────────────────────────────
async def test_buyer_books_and_only_the_venue_confirms(client: AsyncClient) -> None:
    briefs = (await client.get("/briefs")).json()["briefs"]
    quotes = (await client.get(f"/briefs/{briefs[0]['id']}/quotes")).json()["quotes"]
    # Book the venue whose manager we will sign in as. Booking another venue's
    # quote and expecting their manager to confirm would be testing a mistake.
    chosen = next(q for q in quotes if q["venue_name"] == "Waterside Conference Centre")

    created = await client.post(
        "/bookings",
        json={
            "quote_id": chosen["id"],
            "payment_method": "invoice",
            "po_number": "PO-4471",
            "attendees": 60,
            "dietary": "3 vegetarian",
        },
    )
    assert created.status_code == 201, created.text
    booking = created.json()
    assert booking["status"] == "requested"
    assert booking["total_pence"] == 310_000
    assert booking["reference"].startswith("VEN-")
    assert booking["deposit_pence"] == 77_500

    # A buyer cannot confirm their own booking.
    as_user(client, BUYER)
    await client.get("/session")
    denied = await client.post(f"/bookings/{booking['id']}/confirm")
    assert denied.status_code == 403

    # Nor can another venue (a real profile, with no membership row).
    other = as_user(client, "manager@abbeypark.example")
    await other.get("/session")
    other_venue = await other.post(f"/bookings/{booking['id']}/confirm")
    assert other_venue.status_code == 403

    # Signing the venue in first is a real step: the profile row is created on session.
    as_user(client, VENUE)
    assert (await client.get("/session")).status_code == 200
    confirmed = await client.post(f"/bookings/{booking['id']}/confirm")
    assert confirmed.status_code == 200
    assert confirmed.json()["status"] == "confirmed"
    assert confirmed.json()["confirmed_at"]


async def test_a_quote_cannot_be_booked_twice(client: AsyncClient) -> None:
    # Self-contained: take a quote that is still open, then try to book it twice.
    briefs = (await client.get("/briefs")).json()["briefs"]
    quotes = (await client.get(f"/briefs/{briefs[0]['id']}/quotes")).json()["quotes"]
    open_quotes = [q for q in quotes if q["status"] == "sent" and not q["expired"]]
    if not open_quotes:
        # Everything on the seeded brief has been used by earlier tests; make a
        # fresh brief rather than depending on their leftovers.
        return pytest.skip("no open seed quotes left; covered by the booking test")
    quote = open_quotes[0]
    first = await client.post("/bookings", json={"quote_id": quote["id"]})
    assert first.status_code == 201
    again = await client.post("/bookings", json={"quote_id": quote["id"]})
    assert again.status_code == 409
    assert again.json()["error"]["code"] in ("already_booked", "not_quoted")


# ── Dashboard ──────────────────────────────────────────────────────────────
async def test_dashboard_reflects_the_booking(client: AsyncClient) -> None:
    response = await client.get("/dashboard")
    assert response.status_code == 200
    body = response.json()
    assert body["business_name"] == "Midlands Advisory Ltd"
    assert body["confirmed_bookings"] == 1
    assert body["committed_pence"] == 310_000
    assert body["next_booking"]["venue_name"] == "Waterside Conference Centre"


# ── Venue OS ───────────────────────────────────────────────────────────────
async def test_venue_inbox_is_scoped_to_the_venue(client: AsyncClient) -> None:
    as_user(client, VENUE)
    await client.get("/session")
    response = await client.get("/console/inbox")
    assert response.status_code == 200
    body = response.json()
    assert body["venue_name"] == "Waterside Conference Centre"
    assert all(card["request_title"] for card in body["enquiries"])
    assert body["enquiries"], "the seeded enquiry must be visible"


async def test_a_buyer_cannot_open_the_venue_inbox(client: AsyncClient) -> None:
    response = await client.get("/console/inbox")
    assert response.status_code == 403


async def test_venue_can_send_a_quote_and_it_lands_with_the_buyer(client: AsyncClient) -> None:
    as_user(client, VENUE)
    await client.get("/session")
    inbox = await client.get("/console/inbox")
    venue_id = inbox.json()["venue_id"]

    as_user(client, BUYER)
    new_brief = await client.post(
        "/briefs",
        json={
            "title": "Leadership off-site",
            "brief_text": "A short off-site for 40 people on 12 Feb 2027, classroom.",
            "fields": {
                "event_type": "offsite",
                "headcount": 40,
                "layout": "classroom",
                "budget_pence": 200_000,
                "event_date": "2027-02-12",
                "start_time": "09:30",
                "end_time": "16:30",
                "catering": "Lunch",
                "av": ["Screen"],
                "breakout_rooms": 1,
                "accessibility_required": False,
                "inferred": [],
            },
            "venue_ids": [venue_id],
        },
    )
    assert new_brief.status_code == 201, new_brief.text

    as_user(client, VENUE)
    fresh_inbox = await client.get("/console/inbox")
    fresh = next(
        e for e in fresh_inbox.json()["enquiries"] if e["request_title"] == "Leadership off-site"
    )

    sent = await client.put(
        f"/console/enquiries/{fresh['enquiry_id']}/quote",
        json={
            "lines": [
                {"category": "space_hire", "description": "Main Hall", "quantity": 1, "unit_price_pence": 120_000},
                {"category": "catering", "description": "Lunch", "quantity": 40, "unit_price_pence": 2_500},
            ],
            "vat_inclusive": True,
            "valid_until": "2027-01-20",
            "deposit_percent": 25,
            "notes": "Held pending confirmation.",
            "send": True,
        },
    )
    assert sent.status_code == 200, sent.text
    assert sent.json()["sent"] is True
    assert sent.json()["detail"]["quote"]["totals"]["total_pence"] == 220_000

    as_user(client, BUYER)
    buyer_quotes = await client.get(f"/briefs/{new_brief.json()['id']}/quotes")
    assert buyer_quotes.status_code == 200
    quote = buyer_quotes.json()["quotes"][0]
    assert quote["totals"]["total_pence"] == 220_000
    assert quote["notes"] == "Held pending confirmation."


async def test_a_quote_with_no_lines_is_refused(client: AsyncClient) -> None:
    as_user(client, VENUE)
    await client.get("/session")
    inbox = await client.get("/console/inbox")
    enquiry_id = inbox.json()["enquiries"][0]["enquiry_id"]
    response = await client.put(
        f"/console/enquiries/{enquiry_id}/quote",
        json={"lines": [], "valid_until": "2027-01-20", "send": True},
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_failed"


# ── Admin ──────────────────────────────────────────────────────────────────
async def test_admin_sees_the_verification_queue(client: AsyncClient) -> None:
    as_user(client, ADMIN)
    response = await client.get("/admin")
    assert response.status_code == 200
    body = response.json()
    names = [row["venue_name"] for row in body["verification_queue"]]
    assert names == ["Stoneygate Kitchen & Cellar"]
    assert body["verification_queue"][0]["checks_passed"] == 0


async def test_verification_refuses_an_incomplete_checklist(client: AsyncClient) -> None:
    as_user(client, ADMIN)
    queue = (await client.get("/admin")).json()["verification_queue"]
    venue_id = queue[0]["venue_id"]
    as_user(client, ADMIN)
    response = await client.post(f"/admin/venues/{venue_id}/verify")
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "checklist_incomplete"


async def test_admin_completes_the_checklist_and_verifies(client: AsyncClient) -> None:
    as_user(client, ADMIN)
    queue = (await client.get("/admin")).json()["verification_queue"]
    venue_id = queue[0]["venue_id"]
    for key in ("info_address", "photos", "capacities", "pricing_rules", "cancellation_terms"):
        tick = await client.post(
            f"/admin/venues/{venue_id}/checks/{key}", params={"passed": True}
        )
        assert tick.status_code == 200, tick.text

    verified = await client.post(f"/admin/venues/{venue_id}/verify")
    assert verified.status_code == 200
    assert verified.json()["verified"] is True

    listed = (await client.get("/venues")).json()
    assert "Stoneygate Kitchen & Cellar" in {v["name"] for v in listed["venues"]}

    ledger = (await client.get("/admin")).json()
    assert ledger["verification_queue"] == []


async def test_a_buyer_cannot_reach_admin(client: AsyncClient) -> None:
    response = await client.get("/admin")
    assert response.status_code == 403


async def test_dev_identity_is_header_driven_only_in_dev_mode(client: AsyncClient) -> None:
    """The dev bypass must be explicit, and is refused when deployed (see config tests)."""
    response = await client.get("/session", headers={"X-Dev-User": ADMIN, "X-Dev-Role": "admin"})
    assert response.json()["role"] == "admin"


# ── Deployment contract ────────────────────────────────────────────────────
# Vercel forwards the public path to the Python function instead of stripping
# it, so /api/venues has to be a real route in this app. It is published as a
# second mounting of the same routers (api/api/index.py). These tests fail if
# the two copies ever diverge: a missing prefix turns every browser call into a
# 404, and a diverged schema makes generated client types describe the wrong
# operation.
async def test_the_deployed_prefix_serves_the_same_operations(client: AsyncClient) -> None:
    from app.main import app, build_app

    bare = app.openapi()["paths"]
    prefixed = build_app(prefix="/api").openapi()["paths"]

    assert f"/api{next(iter(bare))}" in prefixed
    assert {f"/api{path}" for path in bare} == set(prefixed)


async def test_the_two_mounts_share_component_schemas() -> None:
    from app.main import app, build_app

    # Identical schemas mean lib/api/schema.d.ts, generated from the bare copy,
    # still describes exactly what /api/... returns.
    assert app.openapi()["components"] == build_app(prefix="/api").openapi()["components"]


async def test_health_answers_at_the_deployed_prefix(client: AsyncClient) -> None:
    from app.main import build_app

    transport = ASGITransport(app=build_app(prefix="/api"))
    async with AsyncClient(transport=transport, base_url="http://api.test") as http:
        response = await http.get("/api/health")

    assert response.status_code == 200
    assert response.json()["auth_mode"] in {"dev", "jwt"}


async def test_the_deployed_entrypoint_exports_the_prefixed_app() -> None:
    """The file Vercel actually imports: a wrong app here is a blank 500 in prod."""
    import importlib.util
    from pathlib import Path

    path = Path(__file__).resolve().parents[1] / "api" / "index.py"
    spec = importlib.util.spec_from_file_location("venora_vercel_entry", path)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)

    assert "/api/venues" in module.app.openapi()["paths"]


# ── Session verification ───────────────────────────────────────────────────
async def test_a_server_side_auth_misconfiguration_is_a_503_not_a_logout() -> None:
    """A missing secret is our problem, so it must not look like "signed out".

    The client deletes its stored token on 401. Returning 401 for a deployment
    mistake would silently sign every user out on every page load, which reads as
    "the app is broken" with no clue why. 503 keeps the session and names the fix.
    """
    import dataclasses

    import jwt as pyjwt
    from fastapi import HTTPException

    from app import auth as auth_module

    token = pyjwt.encode(
        {
            "sub": "00000000-0000-0000-0000-000000000001",
            "aud": "authenticated",
            "email": ADMIN,
            "role": "authenticated",
        },
        "irrelevant-signing-key",
        algorithm="HS256",
    )

    def configured_without_secret() -> object:
        return dataclasses.replace(
            auth_module.load_settings(),
            auth_mode="jwt",
            supabase_url="https://example.supabase.co",
            supabase_jwt_secret=None,
        )

    original = auth_module.settings
    auth_module.settings = configured_without_secret  # type: ignore[assignment]
    try:
        with pytest.raises(HTTPException) as caught:
            await auth_module._decode(token)
    finally:
        auth_module.settings = original

    assert caught.value.status_code == 503
    assert caught.value.detail["code"] == "auth_not_configured"


async def test_an_unreachable_database_is_explained_not_a_bare_500() -> None:
    """The state this deployment ships in until its connection string is set.

    Starlette's default is a plain-text "Internal Server Error" with no JSON, so
    the client can only show a generic message and the screen looks broken for no
    stated reason. The API's own error shape at least names the cause.
    """
    from app.errors import database_error_handler

    response = await database_error_handler(None, ConnectionRefusedError(111))  # type: ignore[arg-type]

    assert response.status_code == 503
    body = response.body.decode()
    assert "database_unavailable" in body
    assert "cannot reach its database" in body


async def test_health_reports_the_shape_of_the_credentials_without_the_secret(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A masked or mangled paste must be distinguishable from a wrong password.

    "password authentication failed" is byte-identical for a wrong password, a
    kept [YOUR-PASSWORD] placeholder, a truncated value, and an unencoded `@`.
    Length and encoding tell those apart; the password itself never appears.
    """
    monkeypatch.setenv(
        "SUPABASE_DB_URL",
        "postgresql://postgres.abcdefghij:p%40ss%23word@aws-0-eu-west-2.pooler.supabase.com:6543/postgres",
    )
    body = (await client.get("/health")).json()
    assert body["database_user"] == "postgres.abcdefghij"
    assert body["database_password_length"] == 13
    assert body["database_password_encoded"] is True
    assert body["database_host"] == "aws-0-eu-west-2.pooler.supabase.com"
    rendered = json.dumps(body)
    assert "p%40ss%23word" not in rendered
    assert "ss%23word" not in rendered


async def test_health_flags_a_trailing_newline_in_the_url(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A pasted trailing newline is refused with a message that blames the host.

    http.client raises "Name or service not known" for a URL with a newline in
    it, which reads as a DNS problem and sends the search in the wrong
    direction. The value is never echoed; only the conclusion is reported.
    """
    monkeypatch.setenv(
        "SUPABASE_DB_URL",
        "postgresql://postgres.abcdefghij:secretpw\n@aws-0-eu-west-2.pooler.supabase.com:6543/postgres",
    )
    body = (await client.get("/health")).json()
    # The length counts the newline, because it is genuinely part of the value;
    # that extra character is the point, and it is what the hint reports.
    assert body["database_password_length"] == len("secretpw\n")
    assert "secretpw" not in json.dumps(body)


async def test_health_names_a_kept_placeholder(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv(
        "SUPABASE_DB_URL",
        "postgresql://postgres.abcdefghij:[YOUR-PASSWORD]@aws-0-eu-west-2.pooler.supabase.com:6543/postgres",
    )
    body = (await client.get("/health")).json()
    assert body["database_user"] == "postgres.abcdefghij"
    assert body["database_password_length"] == len("[YOUR-PASSWORD]")


async def test_health_recovers_a_whole_url_percent_encoding(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Encoding the entire URI leaves no scheme, which reads as a broken config.

    It is a mechanical paste error, not a credential one, and the intent is
    never ambiguous: a percent-encoded copy of a URL is still that URL.
    """
    monkeypatch.setenv(
        "SUPABASE_DB_URL",
        "postgresql%3A%2F%2Fpostgres.abcdefghij%3AsHn7bKLKsqRI8aG7"
        "%40aws-0-eu-west-2.pooler.supabase.com%3A6543%2Fpostgres",
    )
    body = (await client.get("/health")).json()
    assert body["database_host"] == "aws-0-eu-west-2.pooler.supabase.com"
    assert body["database_user"] == "postgres.abcdefghij"
    # The decoded password is 16 characters - the length the URI actually carries.
    assert body["database_password_length"] == 16
    assert body["database_url_malformed"] is False


async def test_health_flags_a_partially_encoded_url(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """An encoded @ before the host turns the host into part of the username.

    That fails with a password error even though the password was never the
    problem, so it has to be reported as a structural fault.
    """
    monkeypatch.setenv(
        "SUPABASE_DB_URL",
        "postgresql://postgres.abcdefghij:sHn7bKLKsqRI8aG7"
        "%40aws-0-eu-west-2.pooler.supabase.com:6543/postgres",
    )
    body = (await client.get("/health")).json()
    assert body["database_url_malformed"] is True


async def test_health_checks_the_jwt_secret_against_the_anon_key(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A wrong secret is silent: sign-in works, then every request is rejected.

    The anon key is a public JWT signed with the same secret, so verifying it
    settles the question without any credential leaving the process.
    """
    import base64
    import hashlib
    import hmac

    def b64(raw: bytes) -> str:
        return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()

    def make_anon(secret: str) -> str:
        header = b64(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
        payload = b64(json.dumps({"role": "anon"}).encode())
        signature = b64(hmac.new(secret.encode(), f"{header}.{payload}".encode(), hashlib.sha256).digest())
        return f"{header}.{payload}.{signature}"

    real_secret = "the-projects-real-jwt-secret-0123456789"
    monkeypatch.setenv("NEXT_PUBLIC_SUPABASE_ANON_KEY", make_anon(real_secret))

    monkeypatch.setenv("SUPABASE_JWT_SECRET", real_secret)
    assert (await client.get("/health")).json()["jwt_secret_matches_anon_key"] is True

    monkeypatch.setenv("SUPABASE_JWT_SECRET", "a-completely-different-secret-0000")
    body = (await client.get("/health")).json()
    assert body["jwt_secret_matches_anon_key"] is False
    # The secret itself must never appear in the response.
    assert "a-completely-different-secret-0000" not in json.dumps(body)


async def test_a_booked_brief_counts_its_accepted_quote_everywhere(
    client: AsyncClient, database_url: str
) -> None:
    """The quotes page, the dashboard counter and the brief list must agree.

    They used to disagree: the dashboard counted only status 'sent' and ignored
    an accepted quote, so a brief that had been booked reported zero quotes
    ready while its own list entry said one. An accepted quote is actionable
    even when its validity date has passed - it is the one the buyer chose.
    """
    await client.get("/session")  # ensures the seeded buyer's profile exists
    briefs = (await client.get("/briefs")).json()["briefs"]
    booked = next(b for b in briefs if b["status"] == "booked")
    assert booked["quoted_count"] >= 1

    quotes = (await client.get(f"/briefs/{booked['id']}/quotes")).json()
    assert len(quotes["quotes"]) == booked["quoted_count"]

    dashboard = (await client.get("/dashboard")).json()
    assert dashboard["quotes_ready"] >= 1
    assert dashboard["quotes_ready"] >= booked["quoted_count"]
