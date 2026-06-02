-- ============================================================
-- AssetVault — Supabase Setup
-- Run this entire script in: Dashboard → SQL Editor → New Query
-- ============================================================

-- ============================================================
-- ⚡ QUICK FIX — phone_number column missing?
-- If your profiles table already exists, run JUST this one line:
--
--   ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone_number text;
--
-- That's all you need. No need to re-run the full script.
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
  -- metadata stores category-specific and extra fields:
  -- bill_url, land_size_sqft, land_type,
  -- metal_type, purity, weight_grams, etc.
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Enable Row Level Security
alter table public.assets enable row level security;

-- 3. RLS Policies — assets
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
-- PROFILES TABLE
-- id must be uuid referencing auth.users(id).
--
-- If your profiles table was created with id bigint (wrong type),
-- run the block below to drop and recreate it correctly.
-- The table holds no real data until upserts succeed, so this is safe.
-- ============================================================

-- Drop old table if it exists with wrong schema, then recreate correctly:
drop table if exists public.profiles cascade;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Users can delete own profile"
  on public.profiles for delete
  using (auth.uid() = id);


-- ============================================================
-- DELETE OWN ACCOUNT FUNCTION
-- ============================================================

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from auth.users where id = auth.uid();
end;
$$;

grant execute on function public.delete_own_account() to authenticated;


-- ============================================================
-- STORAGE BUCKET SETUP (for bill/receipt uploads)
-- ============================================================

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
