-- Daily limit now counts EVERY expense (airtime, data, TV, electricity, exam
-- pins, eSIM, flights, wallet + bank transfers), not just transfers.
-- Money coming in (funding, received transfers) is excluded. Pending purchases count.
create or replace function public.check_daily_transfer_limit(p_user_id uuid, p_amount numeric)
returns void as $$
declare
  v_tier smallint;
  v_limits record;
  v_spent_today numeric;
begin
  select kyc_tier into v_tier from public.users where id = p_user_id;
  select * into v_limits from public.kyc_tier_limits(coalesce(v_tier, 1));
  select coalesce(sum(amount), 0) into v_spent_today
    from public.transactions
    where user_id = p_user_id
      and type not in ('fund_wallet', 'transfer_in')
      and status in ('successful', 'pending')
      and created_at >= (date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos');
  if v_spent_today + p_amount > v_limits.daily_limit then
    raise exception 'This would exceed your daily transfer limit for your account tier. Verify your account or submit enhanced verification to raise your limit.';
  end if;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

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
      and type not in ('fund_wallet', 'transfer_in')
      and status in ('successful', 'pending')
      and created_at >= (date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos');
  return json_build_object(
    'tier', coalesce(v_tier, 1),
    'daily_limit', v_limits.daily_limit,
    'used', v_used,
    'remaining', greatest(v_limits.daily_limit - v_used, 0)
  );
end;
$$ language plpgsql security definer set search_path = public, pg_temp;
revoke execute on function public.check_daily_transfer_limit(uuid, numeric) from public, anon, authenticated;
grant  execute on function public.check_daily_transfer_limit(uuid, numeric) to service_role;
revoke execute on function public.my_daily_transfer_status() from public, anon;
grant  execute on function public.my_daily_transfer_status() to authenticated;
