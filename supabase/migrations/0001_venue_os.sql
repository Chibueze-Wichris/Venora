-- 0001 — Venora marketplace schema (Leicester).
--
-- Lives in its own Postgres schema, ``venora``, deliberately.
--
-- The Supabase project carries the retired vendor-compliance tables in
-- ``public`` (venues, enquiries, bookings, quotes …). Those are empty but are
-- retained: dropping a live project's schema to make room for a rewrite is not
-- a migration, it is a gamble. A separate schema means the new model cannot
-- collide with the old one, and the old one can be dropped later, by hand,
-- once nothing has missed it.
--
-- Conventions:
--   * money is integer PENCE (bigint) suffixed *_pence — never numeric/float;
--   * a venue is not a room: capacity, pricing and availability live on spaces;
--   * no table stores a quote total; totals are derived from proposal_items;
--   * RLS is enabled with no policies: only the FastAPI connection (as the
--     service role) reads or writes. The browser never talks to Postgres.
--   * gen_random_uuid() is core since PostgreSQL 13, so this migration needs
--     no extensions at all — it applies to Supabase and to a bare local
--     Postgres alike.
--
-- Idempotent: safe to re-apply.

begin;

create schema if not exists venora;
set search_path to venora, public;


-- ── Organisations and people ────────────────────────────────────────────────
create table if not exists businesses (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  industry     text,
  team_size    text,
  billing_email text,
  created_at   timestamptz not null default now()
);

comment on table businesses is 'Corporate buyers (organisations that brief events).';

create table if not exists profiles (
  id          uuid primary key default gen_random_uuid(),
  -- Supabase Auth user id. Nullable in dev-auth mode where users are synthetic.
  auth_user_id uuid unique,
  email       text not null,
  full_name   text not null,
  role        text not null default 'buyer'
              check (role in ('buyer', 'venue_manager', 'admin')),
  business_id uuid references businesses(id) on delete set null,
  booking_frequency text,
  event_interests   text[] not null default '{}',
  created_at  timestamptz not null default now()
);

comment on table profiles is 'One row per person; role decides which surface they see.';
-- Unique on the normalised email: it is the identity the API upserts on, so
-- it has to be unique, and `on conflict (lower(email))` needs an index that
-- matches the expression exactly.
create unique index if not exists profiles_email_uidx on profiles (lower(email));
create index if not exists profiles_business_idx on profiles (business_id);

-- ── Venues and spaces ───────────────────────────────────────────────────────
create table if not exists venues (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  kind          text not null
                check (kind in ('hotel','conference_centre','training_venue','restaurant','coworking','event_venue')),
  area          text not null,
  postcode      text,
  address_line  text,
  summary       text,
  station_walk_minutes int,
  cancellation_terms text,
  deposit_percent int not null default 25 check (deposit_percent between 0 and 100),
  response_hours_target int not null default 24,
  verified      boolean not null default false,
  verified_at   timestamptz,
  created_at    timestamptz not null default now()
);

comment on table venues is 'A venue business. Capacity and pricing live on its spaces.';
create index if not exists venues_area_idx on venues (area);
create index if not exists venues_verified_idx on venues (verified);

create table if not exists venue_members (
  venue_id   uuid not null references venues(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (venue_id, profile_id)
);

create table if not exists venue_documents (
  id         uuid primary key default gen_random_uuid(),
  venue_id   uuid not null references venues(id) on delete cascade,
  kind       text not null,
  filename   text not null,
  storage_path text,
  uploaded_at timestamptz not null default now()
);

-- The 5-point verification checklist from the design brief.
create table if not exists venue_verification_checks (
  venue_id   uuid not null references venues(id) on delete cascade,
  check_key  text not null
             check (check_key in ('info_address','photos','capacities','pricing_rules','cancellation_terms')),
  passed     boolean not null default false,
  checked_at timestamptz,
  primary key (venue_id, check_key)
);

create table if not exists spaces (
  id           uuid primary key default gen_random_uuid(),
  venue_id     uuid not null references venues(id) on delete cascade,
  name         text not null,
  size_sqm     int,
  floor        text,
  step_free    boolean not null default false,
  breakout_rooms int not null default 0 check (breakout_rooms >= 0),
  hourly_pence bigint check (hourly_pence >= 0),
  day_rate_pence bigint check (day_rate_pence >= 0),
  min_spend_pence bigint check (min_spend_pence >= 0),
  created_at   timestamptz not null default now()
);

create index if not exists spaces_venue_idx on spaces (venue_id);

create table if not exists space_layouts (
  space_id  uuid not null references spaces(id) on delete cascade,
  layout    text not null
            check (layout in ('classroom','boardroom','theatre','banquet','u-shape','standing')),
  capacity  int not null check (capacity >= 0),
  primary key (space_id, layout)
);

comment on table space_layouts is 'Capacity per layout. Matching uses these, not a single headcount.';

create table if not exists amenities (
  key        text primary key,
  label      text not null,
  icon       text
);

create table if not exists space_amenities (
  space_id   uuid not null references spaces(id) on delete cascade,
  amenity_key text not null references amenities(key) on delete cascade,
  primary key (space_id, amenity_key)
);

create table if not exists availability (
  id         uuid primary key default gen_random_uuid(),
  space_id   uuid not null references spaces(id) on delete cascade,
  day        date not null,
  status     text not null default 'available'
             check (status in ('available','held','booked','blocked')),
  note       text,
  held_until timestamptz,
  unique (space_id, day)
);

create index if not exists availability_day_idx on availability (day);

create table if not exists pricing_rules (
  id         uuid primary key default gen_random_uuid(),
  space_id   uuid not null references spaces(id) on delete cascade,
  kind       text not null
             check (kind in ('hourly','daily','minimum_spend','per_head','package')),
  amount_pence bigint not null check (amount_pence >= 0),
  label      text,
  active     boolean not null default true
);

-- ── Demand: briefs and enquiries ────────────────────────────────────────────
create table if not exists event_requests (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references businesses(id) on delete cascade,
  created_by    uuid not null references profiles(id) on delete restrict,
  title         text not null,
  brief_text    text not null default '',
  status        text not null default 'draft'
                check (status in ('draft','sent','quotes_in','booked','lost')),
  event_type    text,
  layout        text,
  headcount     int check (headcount > 0),
  budget_pence  bigint check (budget_pence >= 0),
  event_date    date,
  start_time    time,
  end_time      time,
  catering      text,
  av            text[] not null default '{}',
  breakout_rooms int not null default 0,
  accessibility_required boolean not null default false,
  notes         text,
  -- Fields the parser inferred rather than read; drives "Inferred, confirm".
  inferred_fields text[] not null default '{}',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists event_requests_business_idx on event_requests (business_id, created_at desc);

create table if not exists request_spaces (
  request_id uuid not null references event_requests(id) on delete cascade,
  space_id   uuid not null references spaces(id) on delete cascade,
  selected_by_buyer boolean not null default true,
  primary key (request_id, space_id)
);

create table if not exists enquiries (
  id             uuid primary key default gen_random_uuid(),
  request_id     uuid not null references event_requests(id) on delete cascade,
  venue_id       uuid not null references venues(id) on delete cascade,
  space_id       uuid references spaces(id) on delete set null,
  status         text not null default 'sent'
                 check (status in ('sent','viewed','quoted','declined','withdrawn','expired')),
  fit_score      int check (fit_score between 0 and 100),
  nudged_at      timestamptz,
  responded_at   timestamptz,
  -- Last moment the venue promises availability; expiry shown to the buyer.
  hold_until     timestamptz,
  created_at     timestamptz not null default now(),
  unique (request_id, venue_id)
);

create index if not exists enquiries_venue_idx on enquiries (venue_id, status);

-- ── Supply: proposals (quotes) ──────────────────────────────────────────────
create table if not exists proposals (
  id            uuid primary key default gen_random_uuid(),
  enquiry_id    uuid not null unique references enquiries(id) on delete cascade,
  venue_id      uuid not null references venues(id) on delete cascade,
  space_id      uuid references spaces(id) on delete set null,
  status        text not null default 'draft'
                check (status in ('draft','sent','accepted','declined','expired')),
  vat_inclusive boolean not null default true,
  valid_until   date not null,
  deposit_percent int not null default 25 check (deposit_percent between 0 and 100),
  cancellation_terms text,
  notes         text,
  ai_drafted    boolean not null default false,
  sent_at       timestamptz,
  created_at    timestamptz not null default now()
);

comment on table proposals is
  'A venue quote. Deliberately has no total column: totals are derived from proposal_items.';

create table if not exists proposal_items (
  id            uuid primary key default gen_random_uuid(),
  proposal_id   uuid not null references proposals(id) on delete cascade,
  category      text not null
                check (category in ('space_hire','catering','av','equipment','parking','service','discount')),
  description   text not null,
  quantity      int not null check (quantity >= 0),
  unit_price_pence bigint not null,
  position      int not null default 0,
  reviewed      boolean not null default true
);

-- Position is a line's identity within a quote: it makes reseeding and
-- reordering idempotent, and keeps the comparison table's row order stable.
create unique index if not exists proposal_items_position_uidx
  on proposal_items (proposal_id, position);

-- ── Bookings, payments, commission ──────────────────────────────────────────
create table if not exists bookings (
  id            uuid primary key default gen_random_uuid(),
  reference     text not null unique,
  proposal_id   uuid not null unique references proposals(id) on delete restrict,
  request_id    uuid not null references event_requests(id) on delete restrict,
  business_id   uuid not null references businesses(id) on delete restrict,
  venue_id      uuid not null references venues(id) on delete restrict,
  status        text not null default 'requested'
                check (status in ('requested','awaiting_confirmation','confirmed','cancelled','completed')),
  total_pence   bigint not null check (total_pence >= 0),
  deposit_pence bigint not null default 0 check (deposit_pence >= 0),
  payment_method text check (payment_method in ('card','invoice')),
  po_number     text,
  attendees     int,
  dietary       text,
  on_the_day_contact text,
  confirmed_at  timestamptz,
  cancelled_at  timestamptz,
  created_at    timestamptz not null default now()
);

comment on column bookings.total_pence is
  'Snapshot of the calculated total at booking time, for invoicing. Never used for comparison.';

create table if not exists payments (
  id         uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  kind       text not null check (kind in ('deposit','balance','refund')),
  amount_pence bigint not null,
  status     text not null default 'pending'
             check (status in ('pending','invoiced','paid','failed')),
  due_on     date,
  paid_at    timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists commission_records (
  id          uuid primary key default gen_random_uuid(),
  booking_id  uuid not null unique references bookings(id) on delete cascade,
  rate_percent int not null check (rate_percent between 0 and 100),
  amount_pence bigint not null,
  status      text not null default 'pending'
              check (status in ('pending','invoiced','paid')),
  created_at  timestamptz not null default now()
);

-- ── Conversation, reviews, audit ────────────────────────────────────────────
create table if not exists conversations (
  id         uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references enquiries(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  sender_profile_id uuid references profiles(id) on delete set null,
  body            text not null,
  ai_drafted      boolean not null default false,
  sent_at         timestamptz not null default now()
);

create table if not exists reviews (
  id         uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references bookings(id) on delete cascade,
  venue_id   uuid not null references venues(id) on delete cascade,
  rating     int check (rating between 1 and 5),
  body       text,
  published  boolean not null default false,
  created_at timestamptz not null default now()
);

comment on table reviews is
  'Only bookings can produce a review; the UI shows nothing until one exists.';

create table if not exists audit_logs (
  id          bigserial primary key,
  actor_id    uuid references profiles(id) on delete set null,
  entity      text not null,
  entity_id   uuid,
  action      text not null,
  detail      jsonb not null default '{}',
  created_at  timestamptz not null default now()
);

create index if not exists audit_logs_entity_idx on audit_logs (entity, entity_id, created_at desc);

-- ── Row level security: locked down, service-role only ──────────────────────
do $$
declare
  t text;
begin
  foreach t in array array[
    'businesses','profiles','venues','venue_members','venue_documents',
    'venue_verification_checks','spaces','space_layouts','amenities',
    'space_amenities','availability','pricing_rules','event_requests',
    'request_spaces','enquiries','proposals','proposal_items','bookings',
    'payments','commission_records','conversations','messages','reviews','audit_logs'
  ]
  loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

commit;
