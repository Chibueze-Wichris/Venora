-- 0002_marketplace.sql — the venue procurement platform (PLAN §11 pivot).
-- Additive: the 0001 compliance tables stay untouched (applied migrations
-- are never edited; the retired schema is simply unused).
--
-- Tables: venues (curated supply), events (organiser briefs),
-- enquiries, quotes, bookings (the transaction ladder).
-- Money is integer pence (bigint); dates are ISO date columns.
-- RLS enabled with zero policies — same discipline as 0001: only the
-- server-side secret key can read or write.

create table if not exists public.venues (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null check (kind in
    ('hotel', 'conference_centre', 'restaurant', 'coworking', 'gallery', 'warehouse')),
  area text not null,
  address text not null default '',
  capacity_theatre integer not null default 0 check (capacity_theatre >= 0),
  capacity_classroom integer not null default 0 check (capacity_classroom >= 0),
  capacity_standing integer not null default 0 check (capacity_standing >= 0),
  day_rate_cents bigint not null check (day_rate_cents >= 0),
  facilities text[] not null default '{}',
  description text not null default '',
  contact_email text not null default '',
  operator_email text,
  status text not null default 'live' check (status in ('live', 'pending', 'archived')),
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  organiser_email text not null,
  company text,
  name text not null,
  description text,
  date_from date not null,
  date_to date,
  headcount integer not null check (headcount >= 1),
  budget_cents bigint check (budget_cents is null or budget_cents >= 0),
  requirements text[] not null default '{}',
  status text not null default 'sourcing' check (status in
    ('draft', 'sourcing', 'awarded', 'closed')),
  created_at timestamptz not null default now()
);

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  message text,
  status text not null default 'sent' check (status in
    ('sent', 'quoted', 'booked', 'declined', 'withdrawn')),
  created_at timestamptz not null default now()
);

create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  price_cents bigint not null check (price_cents > 0),
  inclusions text,
  valid_until date not null,
  notes text,
  status text not null default 'sent' check (status in
    ('draft', 'sent', 'accepted', 'declined', 'expired')),
  created_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  enquiry_id uuid not null references public.enquiries(id) on delete cascade,
  quote_id uuid not null references public.quotes(id) on delete cascade,
  date_from date not null,
  date_to date,
  headcount integer not null check (headcount >= 1),
  price_cents bigint not null check (price_cents >= 0),
  status text not null default 'confirmed' check (status in
    ('confirmed', 'cancelled', 'completed')),
  created_at timestamptz not null default now()
);

create index if not exists events_organiser_idx on public.events (organiser_email);
create index if not exists enquiries_event_idx on public.enquiries (event_id);
create index if not exists enquiries_venue_idx on public.enquiries (venue_id);
create index if not exists quotes_enquiry_idx on public.quotes (enquiry_id);
create index if not exists quotes_venue_idx on public.quotes (venue_id);
create index if not exists bookings_venue_idx on public.bookings (venue_id);
create index if not exists bookings_event_idx on public.bookings (event_id);

alter table public.venues enable row level security;
alter table public.events enable row level security;
alter table public.enquiries enable row level security;
alter table public.quotes enable row level security;
alter table public.bookings enable row level security;

-- Zero policies, deliberately: RLS denies anon/authenticated outright, and
-- the server-side secret key (the only credential the app holds) bypasses
-- RLS. Same posture as 0001_init.sql.