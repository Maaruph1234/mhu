-- Receipts: store who paid whom (recipient / sender names, banks, account numbers).
alter table public.transactions add column if not exists details jsonb;
