-- Run once in the Supabase SQL editor BEFORE turning on purchase collection.
--
-- 1. xw_lock_until: short-lived lock so the balance sync leaves an account
--    alone while a purchase/refund is moving real money.
alter table public.xpresswallet_accounts
  add column if not exists xw_lock_until timestamptz;

-- 2. xw_collected: whether a purchase's money was actually taken from the
--    customer's real Xpress Wallet (so a later refund knows to put it back).
alter table public.transactions
  add column if not exists xw_collected boolean not null default false;

notify pgrst, 'reload schema';
