-- Run once in the Supabase SQL editor, then deploy:
--   supabase functions deploy delete-account
alter table public.users add column if not exists account_status text not null default 'active';
alter table public.users add column if not exists deactivated_at timestamptz;
notify pgrst, 'reload schema';

-- Find deactivated accounts:
--   select id, display_name, email, deactivated_at from public.users where account_status = 'inactive';
