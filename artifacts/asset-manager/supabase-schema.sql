-- Run this SQL in your Supabase project:
-- Dashboard → SQL Editor → New Query → paste and run

-- Create the assets table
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
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.assets enable row level security;

-- Policy: users can only see their own assets
create policy "Users can view their own assets"
  on public.assets for select
  using (auth.uid() = user_id);

-- Policy: users can insert their own assets
create policy "Users can insert their own assets"
  on public.assets for insert
  with check (auth.uid() = user_id);

-- Policy: users can update their own assets
create policy "Users can update their own assets"
  on public.assets for update
  using (auth.uid() = user_id);

-- Policy: users can delete their own assets
create policy "Users can delete their own assets"
  on public.assets for delete
  using (auth.uid() = user_id);

-- Auto-update the updated_at timestamp on row changes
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
