-- Run in the Supabase SQL editor. Safe to re-run.

-- 1. Internal helper functions must not be callable from the app/API by anyone.
--    (They take a user id as a parameter; only other DB functions / service
--    role should call them. transfer_funds calls them as its definer, so it
--    keeps working.)
revoke execute on function public.check_daily_transfer_limit(uuid, numeric) from public, anon, authenticated;
revoke execute on function public.check_balance_cap(uuid, numeric) from public, anon, authenticated;
grant  execute on function public.check_daily_transfer_limit(uuid, numeric) to service_role;
grant  execute on function public.check_balance_cap(uuid, numeric) to service_role;

-- 2. Pin search_path on SECURITY DEFINER functions (prevents hijacking via a
--    malicious schema object).
alter function public.transfer_funds(text, numeric, text) set search_path = public, pg_temp;
alter function public.check_daily_transfer_limit(uuid, numeric) set search_path = public, pg_temp;
alter function public.check_balance_cap(uuid, numeric) set search_path = public, pg_temp;
alter function public.handle_tier3_review() set search_path = public, pg_temp;
alter function public.my_daily_transfer_status() set search_path = public, pg_temp;

-- 3. transfer_funds / my_daily_transfer_status: signed-in users only (not anon).
revoke execute on function public.transfer_funds(text, numeric, text) from public, anon;
grant  execute on function public.transfer_funds(text, numeric, text) to authenticated;
revoke execute on function public.my_daily_transfer_status() from public, anon;

-- 4. Users must not be able to edit their own balance / tier / status from the
--    app. Block client updates to those columns (service role + SECURITY
--    DEFINER functions are unaffected).
create or replace function public.protect_users_sensitive_columns() returns trigger as $$
begin
  -- NOT security definer on purpose: current_user is then the real caller.
  -- Direct app updates run as 'authenticated'; transfer_funds & other
  -- SECURITY DEFINER functions run as the owner, and edge functions as
  -- service_role, so they are unaffected.
  if current_user in ('authenticated', 'anon') then
    new.wallet_balance := old.wallet_balance;
    new.kyc_tier       := old.kyc_tier;
    new.account_status := old.account_status;
  end if;
  return new;
end;
$$ language plpgsql set search_path = public, pg_temp;

drop trigger if exists protect_users_sensitive on public.users;
create trigger protect_users_sensitive
  before update on public.users
  for each row execute function public.protect_users_sensitive_columns();

notify pgrst, 'reload schema';

-- ============================================================================
-- DIAGNOSTICS -- run these separately and read the results:
--
-- (a) Tables in public WITHOUT row level security (should return no rows):
--   select tablename from pg_tables where schemaname='public' and not rowsecurity;
--
-- (b) Every policy on users/transactions (look for anything letting a user
--     UPDATE/INSERT/DELETE money fields, or SELECT other people's rows):
--   select tablename, policyname, cmd, roles, qual, with_check
--   from pg_policies where schemaname='public' and tablename in ('users','transactions','tier3_verifications');
--
-- (c) Storage buckets that are public (tier3-documents must be false):
--   select id, public from storage.buckets;
--
-- (d) Functions the anonymous/public role can run:
--   select routine_name from information_schema.routine_privileges
--   where routine_schema='public' and grantee in ('anon','PUBLIC') and privilege_type='EXECUTE';
-- ============================================================================
