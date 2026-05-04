# AssetVault — Personal Asset Manager

A React SPA for managing personal assets (vehicles, electronics, jewellery, land) with Supabase authentication and real-time data.

## Architecture

- **Frontend**: React + Vite (artifact: `asset-manager`, preview path: `/`)
- **Auth & Database**: Supabase (email/password auth + PostgreSQL with RLS)
- **Routing**: Wouter
- **UI**: shadcn/ui components + Tailwind CSS

## Key Files

```
artifacts/asset-manager/
  src/
    App.tsx                    # Root with auth guards and routing
    contexts/AuthContext.tsx   # Supabase auth context + useAuth hook
    lib/supabase.ts            # Supabase client + TypeScript types
    pages/
      LoginPage.tsx            # Login + forgot password
      SignupPage.tsx           # Registration
      DashboardPage.tsx        # Portfolio overview with stats
      AssetsPage.tsx           # Full asset list with filtering/search
    components/
      Layout.tsx               # Sidebar layout (desktop + mobile)
      AssetFormDialog.tsx      # Add/Edit asset modal form
  supabase-schema.sql          # SQL to run in Supabase dashboard
```

## Environment Variables (Secrets)

- `VITE_SUPABASE_URL` — Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — Supabase anon/public key

## Supabase Setup

Run `artifacts/asset-manager/supabase-schema.sql` in the Supabase SQL editor to create:
- `assets` table with RLS policies (users see only their own data)
- Auto-updating `updated_at` trigger

## Features

- Email/password authentication (login, signup, forgot password)
- Dashboard with total portfolio value and category breakdown
- Asset management for: Vehicles, Electronics, Jewellery, Land
- Add, edit, delete assets with gain/loss calculation
- Filter by category + search by name/description/location
- Responsive design with collapsible mobile sidebar
