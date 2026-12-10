-- 0003 — the uniqueness `ensure_profile()` already assumed.
--
-- `profiles_email_idx` is a plain index, but `ensure_profile()` inserts with
-- ``on conflict (lower(email))``, which Postgres accepts only when a UNIQUE
-- index exists on that exact expression. Against the live project every first
-- sign-in would fail with "there is no unique or exclusion constraint matching
-- the ON CONFLICT specification".
--
-- Portable on purpose: this file needs no Supabase-specific schema, so it runs
-- identically on the live project, on a local cluster, and in the test suite.
--
-- Safe to run more than once.

begin;

-- The old index was not unique, so duplicate emails were possible. A unique
-- index would fail if any exist, so merge them first: keep the oldest profile
-- and move every venue membership onto it, so nobody loses access.
with ranked as (
  select id,
         lower(email) as email,
         row_number() over (partition by lower(email) order by created_at, id) as rn
    from venora.profiles
),
dupes as (
  select r.id, keeper.id as keeper_id
    from ranked r
    join ranked keeper
      on keeper.email = r.email and keeper.rn = 1
   where r.rn > 1
)
update venora.venue_members vm
   set profile_id = d.keeper_id
  from dupes d
 where vm.profile_id = d.id;

delete from venora.profiles p
 using (
   select id from (
     select id, row_number() over (partition by lower(email) order by created_at, id) as rn
       from venora.profiles
   ) ranked where rn > 1
 ) d
 where p.id = d.id;

drop index if exists venora.profiles_email_idx;
create unique index if not exists profiles_email_uidx
  on venora.profiles (lower(email));

comment on index venora.profiles_email_uidx is
  'Required by ensure_profile(): on conflict (lower(email)) needs a unique expression index.';

commit;
