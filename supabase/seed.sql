-- Household — first household
--
-- Run once, in the Supabase SQL editor, AFTER you have signed in to the app at
-- least once. Signing in is what creates your account; this links it to a new
-- household and puts its people in it.
--
-- It adds no tasks, events, bills or pantry items. Those are the household's
-- own, added in the app by an adult; anything made up here would earn a child
-- points and streaks nobody worked for.
--
-- Change the lines marked EDIT before running. The names are placeholders on
-- purpose — this file lives in a public repository.
--
-- It runs as the project owner, so row-level security does not apply to it.
-- Nothing here should ever be run from the app.

do $$
declare
  -- EDIT: the address you signed in to the app with.
  my_email   text := 'you@example.com';

  -- EDIT: what the household and its people are called.
  home_name  text := 'Our home';
  my_name    text := 'Jamie';
  other_name text := 'Sam';    -- a second adult, who can sign in later
  child_name text := 'Alex';

  -- EDIT: the weekly spending ceiling on the Money screen. The app has no
  -- screen for changing it yet.
  weekly_budget numeric := 6000;

  uid uuid;
  hh  uuid;
begin
  select id into uid from auth.users where lower(email) = lower(my_email);
  if uid is null then
    raise exception 'No account for %. Sign in to the app with that address first, then run this again.', my_email;
  end if;

  if exists (select 1 from member where user_id = uid) then
    raise exception '% is already in a household. Nothing was changed.', my_email;
  end if;

  -- ── The household and its people ──────────────────────────────────────

  insert into household (name) values (home_name) returning id into hh;

  insert into member (household_id, user_id, display_name, role, accent)
  values (hh, uid, my_name, 'adult', 'sage');

  -- No user_id: a member does not need a login to be assigned work.
  insert into member (household_id, display_name, role, accent)
  values (hh, other_name, 'adult', 'clay');

  insert into member (household_id, display_name, role, accent)
  values (hh, child_name, 'child', 'gold');

  insert into budget (household_id, period, amount) values (hh, 'weekly', weekly_budget);

  raise notice 'Created "%" with % as its first adult. Reload the app.', home_name, my_email;
end
$$;

-- ── Later: everyone else ─────────────────────────────────────────────────
--
-- Invite them from the app: tap your initial on Home, then Invite beside their
-- name. Their first sign-in with that address makes them that member (0011,
-- ADR 0006). There is no SQL step any more.
