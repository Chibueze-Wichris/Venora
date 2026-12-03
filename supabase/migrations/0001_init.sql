-- Venora initial schema (PLAN §6).
--
-- Conventions: money as integer cents (jsonb), dates as ISO strings,
-- check constraints instead of enum types, timestamptz everywhere.
--
-- Security posture for the MVP: single-workspace, no end-user auth.
-- RLS is ENABLED with ZERO policies on every table: the anon and
-- authenticated roles are denied by default, and the server-side secret
-- key (the only credential the app holds, never shipped to a browser)
-- bypasses RLS. Do not add anon policies.

create table if not exists vendors (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name <> ''),
  category text not null default 'general',
  contact_email text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists vendor_documents (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references vendors(id) on delete cascade,
  doc_type text not null check (doc_type in ('w9','coi','invoice','bank_letter','other')),
  title text not null,
  storage_path text not null,
  content_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0,
  status text not null default 'pending'
    check (status in ('pending','review','accepted','failed')),
  uploaded_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists extraction_proposals (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references vendor_documents(id) on delete cascade,
  source text not null check (source in ('rules','ai','manual')),
  fields jsonb not null default '{}'::jsonb,
  confidence numeric(3,2) not null default 0,
  notes jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  applied_at timestamptz
);

create table if not exists compliance_records (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references vendors(id) on delete cascade,
  kind text not null check (kind in ('w9','coi','invoice','bank')),
  value jsonb not null default '{}'::jsonb,
  document_id uuid references vendor_documents(id) on delete set null,
  confirmed_at timestamptz not null default now()
);

create index if not exists vendor_documents_vendor_idx
  on vendor_documents(vendor_id);
create index if not exists extraction_proposals_document_idx
  on extraction_proposals(document_id);
create index if not exists compliance_records_vendor_idx
  on compliance_records(vendor_id);

alter table vendors enable row level security;
alter table vendor_documents enable row level security;
alter table extraction_proposals enable row level security;
alter table compliance_records enable row level security;