-- 0004 — connect Supabase Auth to venora.profiles.
--
-- Before this, `auth.users` and `venora.profiles` had no relationship at all:
-- zero rows in one, three in the other, and nothing that would ever join them.
-- The API therefore recognised people by matching email strings, which means a
-- changed email silently becomes a different person. This trigger creates the
-- profile at signup and links it by ``auth.users.id``.
--
-- Supabase only. It writes to the ``auth`` schema, which a plain Postgres (the
-- test suite, a local cluster) does not have. That is not a gap: the API never
-- creates auth users itself, so with no auth users there is nothing to connect,
-- and `ensure_profile()` creates the row on first sight instead.
--
-- Safe to run more than once.

begin;

-- ── 1. Create the profile when a user signs up ──────────────────────────────
-- SECURITY DEFINER because the trigger runs as the auth service, which has no
-- rights on the venora schema. `search_path` is pinned to defeat the usual
-- search_path injection on definer functions.
create or replace function venora.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = venora, pg_temp
as $$
declare
  chosen_role text;
begin
  -- Role comes from app_metadata, which only the server can write, and is
  -- checked against a fixed list. user_metadata is editable by the account
  -- holder, so letting it decide a role would let anyone sign up as an admin.
  chosen_role := coalesce(new.raw_app_meta_data ->> 'venora_role', 'buyer');
  if chosen_role not in ('buyer', 'venue_manager', 'admin') then
    chosen_role := 'buyer';
  end if;

  insert into venora.profiles (auth_user_id, email, full_name, role)
  values (
    new.id,
    lower(new.email),
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      initcap(replace(split_part(new.email, '@', 1), '.', ' '))
    ),
    chosen_role
  )
  on conflict (lower(email)) do update
    set auth_user_id = excluded.auth_user_id,
        full_name    = coalesce(nullif(venora.profiles.full_name, ''), excluded.full_name)
    where venora.profiles.auth_user_id is null;

  return new;
end;
$$;

comment on function venora.handle_new_auth_user() is
  'Creates the venora profile for a new auth user, so identity is linked by id rather than email.';

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function venora.handle_new_auth_user();

-- ── 2. Backfill users who signed up before the trigger existed ──────────────
insert into venora.profiles (auth_user_id, email, full_name, role)
select u.id,
       lower(u.email),
       coalesce(
         nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
         initcap(replace(split_part(u.email, '@', 1), '.', ' '))
       ),
       case
         when coalesce(u.raw_app_meta_data ->> 'venora_role', '') in
              ('buyer', 'venue_manager', 'admin')
           then u.raw_app_meta_data ->> 'venora_role'
         else 'buyer'
       end
  from auth.users u
 where u.email is not null
on conflict (lower(email)) do update
  set auth_user_id = excluded.auth_user_id
  where venora.profiles.auth_user_id is null;

-- ── 3. Adopt links for profiles seeded before auth existed ─────────────────
-- The three demo buyers and vendors were seeded with fixed emails before any
-- auth user existed. If one of those people has since signed up, link them.
update venora.profiles p
   set auth_user_id = u.id
  from auth.users u
 where lower(u.email) = lower(p.email)
   and p.auth_user_id is null;

commit;

-- ── 5. Demo accounts ────────────────────────────────────────────────────────
-- The three seeded profiles also need a real way to sign in once the frontend
-- stops offering the dev switcher. Supabase's SQL editor runs as `postgres`,
-- which may insert into `auth.users` directly; the trigger above then links the
-- profile by the same path any self-service signup takes, which is the point of
-- putting it in this file rather than doing it by hand once.
--
-- The password is deliberately fixed and public: these are demo accounts on a
-- private, Deployment-Protected site. Rotate or delete them before the project
-- is ever opened to the public.
--
-- Safe to run more than once: the loop skips any email that already exists.
do $$
declare
  seed record;
  uid uuid;
  pw text := 'Venora!Demo2026';
begin
  for seed in
    select * from (values
      ('claire.bennett@midlandsadvisory.co.uk', 'Claire Bennett', 'buyer'),
      ('tom.harding@watersideleicester.co.uk', 'Tom Harding', 'venue_manager'),
      ('ops@venora.co.uk', 'Venora Ops', 'admin')
    ) as v(email, full_name, role)
  loop
    select u.id into uid from auth.users u where lower(u.email) = seed.email limit 1;
    if uid is not null then
      continue;
    end if;

    uid := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
      seed.email, extensions.crypt(pw, extensions.gen_salt('bf')), now(),
      -- Role lives in app_metadata: the account holder can edit user_metadata,
      -- so putting it there would let anyone sign up as an administrator.
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'),
                         'role', seed.role),
      jsonb_build_object('full_name', seed.full_name),
      now(), now(), '', '', '', ''
    );

    insert into auth.identities (
      id, user_id, provider_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), uid, uid::text,
      jsonb_build_object('sub', uid::text, 'email', seed.email, 'email_verified', true),
      'email', now(), now(), now()
    );
  end loop;
end $$;

commit;
