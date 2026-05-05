-- ============================================================
-- AssetVault — Supabase Setup
-- Run this entire script in: Dashboard → SQL Editor → New Query
-- ============================================================

-- 1. Create the assets table
create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text not null check (category in ('vehicle', 'electronics', 'jewellery', 'land')),
  description text,
  estimated_value numeric(15, 2) not null default 0,
  purchase_price numeric(15, 2),
  purchase_date date,
  location text,
  notes text,
  -- metadata stores extra fields e.g. { "bill_url": "https://..." }
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Enable Row Level Security
alter table public.assets enable row level security;

-- 3. RLS Policies
create policy "Users can view their own assets"
  on public.assets for select
  using (auth.uid() = user_id);

create policy "Users can insert their own assets"
  on public.assets for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own assets"
  on public.assets for update
  using (auth.uid() = user_id);

create policy "Users can delete their own assets"
  on public.assets for delete
  using (auth.uid() = user_id);

-- 4. Auto-update the updated_at timestamp
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger assets_updated_at
  before update on public.assets
  for each row execute function public.handle_updated_at();


-- ============================================================
-- STORAGE BUCKET SETUP (for bill/receipt uploads)
-- ============================================================
-- Run this separately AFTER the table is created.
-- Go to: Dashboard → Storage → New bucket
--   Name: asset-bills
--   Public: YES  (so bill URLs are accessible without a signed URL)
--
-- Then add these storage policies via: Storage → asset-bills → Policies

-- Allow users to upload their own files
-- (Dashboard → Storage → Policies → New policy → "For full customization")
--
-- INSERT policy:
--   Policy name: Users can upload their own bills
--   Allowed operation: INSERT
--   Target roles: authenticated
--   USING expression: (select auth.uid()::text) = (storage.foldername(name))[1]
--
-- SELECT policy:
--   Policy name: Anyone can view bills
--   Allowed operation: SELECT
--   Target roles: public
--   USING expression: true
--
-- UPDATE / DELETE policy:
--   Policy name: Users can manage their own bills
--   Allowed operations: UPDATE, DELETE
--   Target roles: authenticated
--   USING expression: (select auth.uid()::text) = (storage.foldername(name))[1]
--
-- Quick SQL alternative — run in SQL Editor after creating the bucket:

insert into storage.buckets (id, name, public)
values ('asset-bills', 'asset-bills', true)
on conflict (id) do nothing;

create policy "Users can upload their own bills"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'asset-bills' and
    (select auth.uid()::text) = (storage.foldername(name))[1]
  );

create policy "Public bill access"
  on storage.objects for select
  to public
  using (bucket_id = 'asset-bills');

create policy "Users can manage their own bills"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'asset-bills' and
    (select auth.uid()::text) = (storage.foldername(name))[1]
  );
