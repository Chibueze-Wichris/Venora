-- Venora production demo seed (applied via connector after 0001_init).
-- Mirrors src/server/seed.ts: one vendor per compliance status, relative
-- dates so the dashboard stays truthful. Idempotent: both inserts are
-- guarded so re-running does nothing once data exists.
--
-- NOTE: no vendor_documents rows here — documents require storage objects,
-- which only the app itself creates through the FileStore seam. The seed
-- gives production the same dashboard statuses; upload real documents in
-- the app to exercise the full loop.

insert into vendors (name, category, contact_email, notes)
select t.name, t.category, t.contact_email, t.notes
from (values
  ('Meridian Freight Co.',    'freight',      'ap@meridianfreight.example',      'Primary LTL carrier, Gulf Coast lanes.'),
  ('Bluewater Logistics LLC', 'logistics',    'billing@bluewaterlogistics.example', 'Ocean freight forwarder.'),
  ('Apex Office Supply Co.',  'supplies',     'orders@apexsupply.example',       null),
  ('Northline Electrical LLC','construction', 'office@northline-electrical.example', null),
  ('Solstice Media Group',    'media',        'accounts@solsticemedia.example',  null)
) as t(name, category, contact_email, notes)
where not exists (select 1 from vendors);

insert into compliance_records (vendor_id, kind, value)
select v.id, r.kind, r.value
from (values
  ('Meridian Freight Co.',     'w9',  '{"ein":"47-1234567","businessName":"Meridian Freight Co."}'::jsonb),
  ('Meridian Freight Co.',     'coi', jsonb_build_object('expirationDate', to_char(now() + interval '21 days',  'YYYY-MM-DD'), 'insurer', 'Atlantic Mutual Insurance Company', 'policyNumber', 'POL-2026-3321')),
  ('Bluewater Logistics LLC',  'w9',  '{"ein":"82-4455912","businessName":"Bluewater Logistics LLC"}'::jsonb),
  ('Bluewater Logistics LLC',  'coi', jsonb_build_object('expirationDate', to_char(now() + interval '212 days', 'YYYY-MM-DD'), 'insurer', 'Pacific Indemnity', 'policyNumber', 'PIP-88412-C')),
  ('Bluewater Logistics LLC',  'invoice', '{"invoiceNumber":"BW-2026-0912","totalCents":1284000,"currency":"USD"}'::jsonb),
  ('Bluewater Logistics LLC',  'invoice', '{"invoiceNumber":"BW-2026-1044","totalCents":96250,"currency":"USD"}'::jsonb),
  ('Apex Office Supply Co.',   'coi', jsonb_build_object('expirationDate', to_char(now() + interval '140 days', 'YYYY-MM-DD'), 'insurer', 'Midwest Casualty')),
  ('Northline Electrical LLC', 'w9',  '{"ein":"36-9981234","businessName":"Northline Electrical LLC"}'::jsonb),
  ('Northline Electrical LLC', 'coi', jsonb_build_object('expirationDate', to_char(now() - interval '12 days',  'YYYY-MM-DD'), 'insurer', 'Great Lakes Mutual Insurance Co.')),
  ('Solstice Media Group',     'w9',  '{"ein":"88-1122334","businessName":"Solstice Media Group"}'::jsonb)
) as r(vendor_name, kind, value)
join vendors v on v.name = r.vendor_name
where not exists (select 1 from compliance_records);

-- Private storage bucket for vendor documents. Bytes move only between the
-- server-side FileStore adapter and the streaming route; the bucket is
-- never public.
insert into storage.buckets (id, name, public)
values ('vendor-documents', 'vendor-documents', false)
on conflict (id) do nothing;