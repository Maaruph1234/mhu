-- KYC: NIN + passport (Tier 2) and utility-bill (Tier 3) submissions.
-- Safe to run more than once. Run in the Supabase SQL editor.

create table if not exists public.tier3_verifications (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.users(id) on delete cascade,
  document_type text not null check (document_type in ('utility_bill', 'drivers_license', 'voters_card', 'passport', 'nin_slip')),
  document_url text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewer_notes text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz
);

-- 'tier2' = passport sent with the NIN for the Tier 2 upgrade;
-- 'tier3' = enhanced-verification document (utility bill etc).
alter table public.tier3_verifications add column if not exists purpose text not null default 'tier3';

alter table public.tier3_verifications enable row level security;
drop policy if exists "Users can view own tier3 submissions" on public.tier3_verifications;
create policy "Users can view own tier3 submissions" on public.tier3_verifications
  for select using (auth.uid() = user_id);

-- Only Tier 3 submissions grant Tier 3 when approved.
create or replace function public.handle_tier3_review() returns trigger as $$
begin
  -- kyc_tier = 3 is set by the tier3-sync-xpress function once Xpress Wallet
  -- confirms (see setup_tier3_sync.sql), not here.
  if new.status in ('approved', 'rejected') and old.reviewed_at is null then
    new.reviewed_at = now();
  end if;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_tier3_verification_reviewed on public.tier3_verifications;
create trigger on_tier3_verification_reviewed
  before update on public.tier3_verifications
  for each row execute function public.handle_tier3_review();

insert into storage.buckets (id, name, public)
values ('tier3-documents', 'tier3-documents', false)
on conflict (id) do nothing;

drop policy if exists "Users can upload own tier3 documents" on storage.objects;
create policy "Users can upload own tier3 documents" on storage.objects
  for insert with check (
    bucket_id = 'tier3-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can view own tier3 documents" on storage.objects;
create policy "Users can view own tier3 documents" on storage.objects
  for select using (
    bucket_id = 'tier3-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
