-- 0002 — Seed: six Leicester venues, their spaces, amenities and live quotes.
--
-- Fictional venues, real city. Every address is in Leicester, every price is
-- in pence, and the three quotes on the sample brief total exactly the
-- £3,100 / £3,050 / £2,780 from the design.
--
-- Idempotent: fixed UUIDs and `on conflict do nothing`. Re-running reseeds
-- nothing, so it can be applied after 0001 without duplicating a venue.

begin;
set search_path to venora, public;

insert into amenities (key, label, icon) values
  ('step_free', 'Step-free access', 'accessible'),
  ('projector', 'Projector & screen', 'videocam'),
  ('screen', 'Screen', 'tv'),
  ('wifi', 'Wi-Fi', 'wifi'),
  ('catering', 'On-site catering', 'restaurant'),
  ('parking', 'Parking', 'local_parking'),
  ('natural_light', 'Natural light', 'wb_sunny'),
  ('video_conf', 'Video conferencing', 'duo'),
  ('whiteboard', 'Whiteboard', 'draw'),
  ('licensed_bar', 'Licensed bar', 'local_bar'),
  ('quiet', 'Quiet', 'volume_off')
on conflict (key) do nothing;

-- ── Venues ─────────────────────────────────────────────────────────────────
insert into venues (id, name, kind, area, postcode, address_line, summary,
                    station_walk_minutes, cancellation_terms, deposit_percent, verified, verified_at)
values
  ('11111111-0000-4000-8000-000000000001', 'Waterside Conference Centre', 'conference_centre',
   'Waterside', 'LE1 3GZ', 'Frog Island, Leicester',
   'Purpose-built corporate venue on the canal. Main hall for up to 180 theatre, two adjoining rooms, on-site catering.', 12,
   'Free cancellation up to 14 days before the event; 50% of the total within 14 days; full charge within 48 hours.', 25, true, now()),
  ('11111111-0000-4000-8000-000000000002', 'The Granby Rooms', 'event_venue',
   'Granby Street', 'LE1 6EA', 'Granby Street, Leicester',
   'Restored Victorian rooms in the city core. High ceilings, natural light, flexible for workshops and private dining.', 6,
   'Free cancellation up to 10 days before the event; no charge within 72 hours.', 25, true, now()),
  ('11111111-0000-4000-8000-000000000003', 'Cultural Quarter Studio', 'training_venue',
   'Cultural Quarter', 'LE1 2DE', 'Rutland Street, Leicester',
   'Bright studio conversion in the Cultural Quarter. Step-free, good AV, and a strong option for training days.', 7,
   'Free cancellation up to 7 days before the event; deposit held within 72 hours.', 20, true, now()),
  ('11111111-0000-4000-8000-000000000004', 'Abbey Park Pavilion', 'event_venue',
   'Abbey Park', 'LE4 5AQ', 'Abbey Park, Leicester',
   'Modern pavilion in Abbey Park. Light, private, with parking, and a straightforward pick for off-sites.', 18,
   'Free cancellation up to 14 days before the event; 50% within 7 days.', 25, true, now()),
  ('11111111-0000-4000-8000-000000000005', 'Stoneygate Kitchen & Cellar', 'restaurant',
   'Stoneygate', 'LE2 2FH', 'Allandale Road, Stoneygate',
   'Private dining and small conferences on the Stoneygate side of the city. Kitchen-led, wine-led, quiet.', 10,
   'Free cancellation up to 5 days before the event; full charge within 48 hours.', 25, false, null),
  ('11111111-0000-4000-8000-000000000006', 'Haymarket Business Lounge', 'coworking',
   'Haymarket', 'LE1 5HF', 'Belgrave Gate, Leicester',
   'Flexible boardrooms by the station, bookable by the hour. Best for small leadership meetings.', 2,
   'Free cancellation up to 48 hours before the event.', 30, true, now())
on conflict (id) do nothing;

-- ── Spaces ─────────────────────────────────────────────────────────────────
insert into spaces (id, venue_id, name, size_sqm, floor, step_free, breakout_rooms, hourly_pence, day_rate_pence, min_spend_pence)
values
  ('22222222-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000001', 'Waterside Main Hall', 210, 'Ground', true, 3, 15000, 115000, 180000),
  ('22222222-0000-4000-8000-000000000002', '11111111-0000-4000-8000-000000000001', 'Canal Room', 70, 'Ground', true, 1, 7500, 60000, null),
  ('22222222-0000-4000-8000-000000000003', '11111111-0000-4000-8000-000000000001', 'Frog Island Suite', 55, 'First', true, 0, 5500, 45000, null),
  ('22222222-0000-4000-8000-000000000004', '11111111-0000-4000-8000-000000000002', 'Granby Function Room', 130, 'Ground', true, 2, 11000, 90000, null),
  ('22222222-0000-4000-8000-000000000005', '11111111-0000-4000-8000-000000000002', 'Granby Dining Room', 90, 'First', false, 0, 9000, 75000, null),
  ('22222222-0000-4000-8000-000000000006', '11111111-0000-4000-8000-000000000003', 'Studio One', 120, 'First', true, 0, 8000, 54000, null),
  ('22222222-0000-4000-8000-000000000007', '11111111-0000-4000-8000-000000000003', 'Studio Two', 65, 'Second', true, 0, 5000, 36000, null),
  ('22222222-0000-4000-8000-000000000008', '11111111-0000-4000-8000-000000000004', 'Abbey Park Pavilion Room', 160, 'Ground', true, 2, 9500, 68000, null),
  ('22222222-0000-4000-8000-000000000009', '11111111-0000-4000-8000-000000000005', 'The Cellar', 85, 'Lower', false, 0, 8500, 62000, 90000),
  ('22222222-0000-4000-8000-00000000000a', '11111111-0000-4000-8000-000000000006', 'Boardroom One', 45, 'Second', true, 0, 3500, 28000, null),
  ('22222222-0000-4000-8000-00000000000b', '11111111-0000-4000-8000-000000000006', 'Boardroom Two', 30, 'Second', true, 0, 2500, 20000, null)
on conflict (id) do nothing;

-- Capacities per layout — the number matching actually reads.
insert into space_layouts (space_id, layout, capacity) values
  ('22222222-0000-4000-8000-000000000001', 'classroom', 100),
  ('22222222-0000-4000-8000-000000000001', 'theatre', 180),
  ('22222222-0000-4000-8000-000000000001', 'boardroom', 40),
  ('22222222-0000-4000-8000-000000000001', 'banquet', 120),
  ('22222222-0000-4000-8000-000000000001', 'standing', 250),
  ('22222222-0000-4000-8000-000000000002', 'classroom', 40),
  ('22222222-0000-4000-8000-000000000002', 'boardroom', 22),
  ('22222222-0000-4000-8000-000000000002', 'theatre', 50),
  ('22222222-0000-4000-8000-000000000003', 'boardroom', 16),
  ('22222222-0000-4000-8000-000000000003', 'classroom', 18),
  ('22222222-0000-4000-8000-000000000004', 'classroom', 60),
  ('22222222-0000-4000-8000-000000000004', 'theatre', 90),
  ('22222222-0000-4000-8000-000000000004', 'boardroom', 24),
  ('22222222-0000-4000-8000-000000000004', 'banquet', 70),
  ('22222222-0000-4000-8000-000000000004', 'standing', 110),
  ('22222222-0000-4000-8000-000000000005', 'banquet', 50),
  ('22222222-0000-4000-8000-000000000005', 'boardroom', 20),
  ('22222222-0000-4000-8000-000000000006', 'classroom', 60),
  ('22222222-0000-4000-8000-000000000006', 'theatre', 80),
  ('22222222-0000-4000-8000-000000000006', 'boardroom', 24),
  ('22222222-0000-4000-8000-000000000006', 'u-shape', 26),
  ('22222222-0000-4000-8000-000000000007', 'classroom', 30),
  ('22222222-0000-4000-8000-000000000007', 'boardroom', 14),
  ('22222222-0000-4000-8000-000000000008', 'classroom', 70),
  ('22222222-0000-4000-8000-000000000008', 'theatre', 110),
  ('22222222-0000-4000-8000-000000000008', 'banquet', 80),
  ('22222222-0000-4000-8000-000000000009', 'boardroom', 20),
  ('22222222-0000-4000-8000-000000000009', 'banquet', 40),
  ('22222222-0000-4000-8000-00000000000a', 'boardroom', 12),
  ('22222222-0000-4000-8000-00000000000a', 'u-shape', 10),
  ('22222222-0000-4000-8000-00000000000b', 'boardroom', 8)
on conflict (space_id, layout) do nothing;

insert into space_amenities (space_id, amenity_key) values
  ('22222222-0000-4000-8000-000000000001', 'step_free'),
  ('22222222-0000-4000-8000-000000000001', 'projector'),
  ('22222222-0000-4000-8000-000000000001', 'catering'),
  ('22222222-0000-4000-8000-000000000001', 'parking'),
  ('22222222-0000-4000-8000-000000000001', 'wifi'),
  ('22222222-0000-4000-8000-000000000001', 'video_conf'),
  ('22222222-0000-4000-8000-000000000002', 'step_free'),
  ('22222222-0000-4000-8000-000000000002', 'screen'),
  ('22222222-0000-4000-8000-000000000002', 'wifi'),
  ('22222222-0000-4000-8000-000000000003', 'step_free'),
  ('22222222-0000-4000-8000-000000000003', 'screen'),
  ('22222222-0000-4000-8000-000000000003', 'wifi'),
  ('22222222-0000-4000-8000-000000000004', 'step_free'),
  ('22222222-0000-4000-8000-000000000004', 'projector'),
  ('22222222-0000-4000-8000-000000000004', 'wifi'),
  ('22222222-0000-4000-8000-000000000004', 'natural_light'),
  ('22222222-0000-4000-8000-000000000004', 'whiteboard'),
  ('22222222-0000-4000-8000-000000000005', 'wifi'),
  ('22222222-0000-4000-8000-000000000005', 'natural_light'),
  ('22222222-0000-4000-8000-000000000005', 'licensed_bar'),
  ('22222222-0000-4000-8000-000000000006', 'step_free'),
  ('22222222-0000-4000-8000-000000000006', 'projector'),
  ('22222222-0000-4000-8000-000000000006', 'catering'),
  ('22222222-0000-4000-8000-000000000006', 'wifi'),
  ('22222222-0000-4000-8000-000000000006', 'natural_light'),
  ('22222222-0000-4000-8000-000000000007', 'step_free'),
  ('22222222-0000-4000-8000-000000000007', 'screen'),
  ('22222222-0000-4000-8000-000000000007', 'wifi'),
  ('22222222-0000-4000-8000-000000000008', 'step_free'),
  ('22222222-0000-4000-8000-000000000008', 'projector'),
  ('22222222-0000-4000-8000-000000000008', 'catering'),
  ('22222222-0000-4000-8000-000000000008', 'parking'),
  ('22222222-0000-4000-8000-000000000008', 'wifi'),
  ('22222222-0000-4000-8000-000000000008', 'natural_light'),
  ('22222222-0000-4000-8000-000000000009', 'catering'),
  ('22222222-0000-4000-8000-000000000009', 'licensed_bar'),
  ('22222222-0000-4000-8000-000000000009', 'quiet'),
  ('22222222-0000-4000-8000-000000000009', 'wifi'),
  ('22222222-0000-4000-8000-00000000000a', 'step_free'),
  ('22222222-0000-4000-8000-00000000000a', 'projector'),
  ('22222222-0000-4000-8000-00000000000a', 'video_conf'),
  ('22222222-0000-4000-8000-00000000000a', 'wifi'),
  ('22222222-0000-4000-8000-00000000000b', 'step_free'),
  ('22222222-0000-4000-8000-00000000000b', 'screen'),
  ('22222222-0000-4000-8000-00000000000b', 'wifi')
on conflict do nothing;

-- Verification checklist. Only Waterside, Granby, Cultural Quarter, Abbey Park
-- and Haymarket have all five; Stoneygate is pending, which is what the admin
-- screen is showing.
insert into venue_verification_checks (venue_id, check_key, passed, checked_at)
select v.id, c.key, (v.verified), case when v.verified then now() else null end
from venues v
cross join (values ('info_address'), ('photos'), ('capacities'), ('pricing_rules'), ('cancellation_terms')) as c(key)
where v.id::text like '11111111-0000-4000-8000-%'
on conflict do nothing;

-- ── The sample brief and its three quotes ─────────────────────────────────
-- Synthetic profiles for the demo. In production these rows appear on first
-- sign-in (auth_user_id is the Supabase Auth uid); dev-auth mode uses the
-- seeded email directly, which is why the local demo needs no email delivery.
-- Dates are 2027, and 14 Jan 2027 is a Thursday (the supplied copy said
-- "Tuesday"; the weekday is a fact, so the copy was corrected).
insert into businesses (id, name, industry, team_size, billing_email) values
  ('33333333-0000-4000-8000-000000000001', 'Midlands Advisory Ltd', 'Professional services', '60–100', 'accounts@midlandsadvisory.co.uk')
on conflict (id) do nothing;

insert into profiles (id, email, full_name, role, business_id, booking_frequency) values
  ('44444444-0000-4000-8000-000000000001', 'claire.bennett@midlandsadvisory.co.uk', 'Claire Bennett', 'buyer',
   '33333333-0000-4000-8000-000000000001', 'Quarterly'),
  ('44444444-0000-4000-8000-000000000002', 'tom.harding@watersideleicester.co.uk', 'Tom Harding', 'venue_manager', null, null),
  ('44444444-0000-4000-8000-000000000003', 'ops@venora.co.uk', 'Venora Ops', 'admin', null, null)
on conflict (id) do nothing;

insert into venue_members (venue_id, profile_id) values
  ('11111111-0000-4000-8000-000000000001', '44444444-0000-4000-8000-000000000002')
on conflict do nothing;

insert into event_requests (id, business_id, created_by, title, brief_text, status,
                            event_type, layout, headcount, budget_pence, event_date,
                            start_time, end_time, catering, av, breakout_rooms,
                            accessibility_required, inferred_fields)
values
  ('55555555-0000-4000-8000-000000000001', '33333333-0000-4000-8000-000000000001',
   '44444444-0000-4000-8000-000000000001',
   'Strategy day — Midlands Advisory',
   'We need a venue in Leicester for 60 employees for a full-day strategy workshop on 14 Jan 2027. Classroom seating, lunch, refreshments, a projector and two breakout rooms. Budget £3,000.',
   'quotes_in', 'workshop', 'classroom', 60, 300000, '2027-01-14',
   '09:00', '17:00', 'Lunch & refreshments', array['Projector'], 2, true, array['startTime','endTime'])
on conflict (id) do nothing;

insert into enquiries (id, request_id, venue_id, space_id, status, fit_score, responded_at) values
  ('66666666-0000-4000-8000-000000000001', '55555555-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001', 'quoted', 80, now() - interval '2 days'),
  ('66666666-0000-4000-8000-000000000002', '55555555-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000002', '22222222-0000-4000-8000-000000000004', 'quoted', 85, now() - interval '1 day'),
  ('66666666-0000-4000-8000-000000000003', '55555555-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000003', '22222222-0000-4000-8000-000000000006', 'quoted', 70, now() - interval '3 days'),
  -- The fourth invitation nobody answered: the "nudge" state in the admin screen.
  ('66666666-0000-4000-8000-000000000004', '55555555-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000004', '22222222-0000-4000-8000-000000000008', 'sent', 75, null)
on conflict (id) do nothing;

insert into proposals (id, enquiry_id, venue_id, space_id, status, vat_inclusive, valid_until,
                       deposit_percent, cancellation_terms, notes, sent_at) values
  ('77777777-0000-4000-8000-000000000001', '66666666-0000-4000-8000-000000000001',
   '11111111-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001', 'sent', true, '2027-01-02', 25,
   'Free cancellation up to 14 days before the event.',
   'Main Hall held for 14 Jan. Smoking area on the canal terrace; parking for 18 cars.', now() - interval '2 days'),
  ('77777777-0000-4000-8000-000000000002', '66666666-0000-4000-8000-000000000002',
   '11111111-0000-4000-8000-000000000002', '22222222-0000-4000-8000-000000000004', 'sent', true, '2027-01-05', 25,
   'Free cancellation up to 10 days before the event.',
   'The Function Room holds 60 classroom with two breakouts on the same floor.', now() - interval '1 day'),
  ('77777777-0000-4000-8000-000000000003', '66666666-0000-4000-8000-000000000003',
   '11111111-0000-4000-8000-000000000003', '22222222-0000-4000-8000-000000000006', 'sent', true, '2027-01-08', 20,
   'Free cancellation up to 7 days before the event.',
   'Studio One. No breakout rooms, but the second floor can be split by arrangement.', now() - interval '3 days')
on conflict (id) do nothing;

-- £3,100 / £3,050 / £2,780, VAT inclusive, itemised. No stored totals.
insert into proposal_items (proposal_id, category, description, quantity, unit_price_pence, position) values
  ('77777777-0000-4000-8000-000000000001', 'space_hire', 'Waterside Main Hall', 1, 120000, 1),
  ('77777777-0000-4000-8000-000000000001', 'catering', 'Delegate lunch', 60, 2500, 2),
  ('77777777-0000-4000-8000-000000000001', 'av', 'AV, 2 breakout rooms', 1, 40000, 3),
  ('77777777-0000-4000-8000-000000000002', 'space_hire', 'Granby Function Room', 1, 90000, 1),
  ('77777777-0000-4000-8000-000000000002', 'catering', 'Delegate lunch', 60, 3000, 2),
  ('77777777-0000-4000-8000-000000000002', 'av', 'AV, 2 breakout rooms', 1, 35000, 3),
  ('77777777-0000-4000-8000-000000000003', 'space_hire', 'Studio One hire', 1, 80000, 1),
  ('77777777-0000-4000-8000-000000000003', 'catering', 'Catering', 60, 2500, 2),
  ('77777777-0000-4000-8000-000000000003', 'av', 'AV', 1, 25000, 3),
  ('77777777-0000-4000-8000-000000000003', 'parking', '18 parking bays', 1, 23000, 4)
-- Without this target the lines double on re-run and every quote silently
-- becomes twice its real price. Caught by re-applying the seed in a test.
on conflict (proposal_id, position) do nothing;

commit;
