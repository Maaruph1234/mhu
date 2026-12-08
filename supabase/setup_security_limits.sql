-- 1) Login lockout state (used by the login-with-lockout edge function).
create table if not exists public.login_attempts (
  email text primary key,
  failed_count integer not null default 0,
  locked_until timestamptz,
  last_failed_at timestamptz
);
alter table public.login_attempts enable row level security; -- no policies: service role only

-- 2) The "day" for the daily transfer limit now rolls over at midnight Lagos time.
create or replace function public.check_daily_transfer_limit(p_user_id uuid, p_amount numeric)
returns void as $$
declare
  v_tier smallint;
  v_limits record;
  v_sent_today numeric;
begin
  select kyc_tier into v_tier from public.users where id = p_user_id;
  select * into v_limits from public.kyc_tier_limits(coalesce(v_tier, 1));

  select coalesce(sum(amount), 0) into v_sent_today
    from public.transactions
    where user_id = p_user_id
      and type in ('transfer_out', 'bank_transfer_out')
      and status = 'successful'
      and created_at >= (date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos');

  if v_sent_today + p_amount > v_limits.daily_limit then
    raise exception 'This would exceed your daily transfer limit for your account tier. Verify your account or submit enhanced verification to raise your limit.';
  end if;
end;
$$ language plpgsql security definer;

-- 3) For the home-screen "remaining today" bar.
create or replace function public.my_daily_transfer_status()
returns json as $$
declare
  v_tier smallint;
  v_limits record;
  v_used numeric;
begin
  select kyc_tier into v_tier from public.users where id = auth.uid();
  select * into v_limits from public.kyc_tier_limits(coalesce(v_tier, 1));
  select coalesce(sum(amount), 0) into v_used
    from public.transactions
    where user_id = auth.uid()
      and type in ('transfer_out', 'bank_transfer_out')
      and status = 'successful'
      and created_at >= (date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos');
  return json_build_object(
    'tier', coalesce(v_tier, 1),
    'daily_limit', v_limits.daily_limit,
    'used', v_used,
    'remaining', greatest(v_limits.daily_limit - v_used, 0)
  );
end;
$$ language plpgsql security definer;
grant execute on function public.my_daily_transfer_status() to authenticated;
