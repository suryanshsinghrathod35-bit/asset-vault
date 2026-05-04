import { createClient } from "@supabase/supabase-js";

const rawUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

if (!rawUrl || !supabaseAnonKey) {
  throw new Error(
    "VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY environment variables are required."
  );
}

// Extract only the origin (https://xxxx.supabase.co) — the secret may have
// been set to a full REST/auth URL like https://xxxx.supabase.co/rest/v1
// which would make every constructed path invalid.
const supabaseUrl = new URL(rawUrl.trim()).origin;
const anonKey = supabaseAnonKey.trim();

export const supabase = createClient(supabaseUrl, anonKey);

export type AssetCategory = "vehicle" | "electronics" | "jewellery" | "land";

export interface Asset {
  id: string;
  user_id: string;
  name: string;
  category: AssetCategory;
  description: string | null;
  estimated_value: number;
  purchase_price: number | null;
  purchase_date: string | null;
  location: string | null;
  notes: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface InsertAsset {
  name: string;
  category: AssetCategory;
  description?: string;
  estimated_value: number;
  purchase_price?: number;
  purchase_date?: string;
  location?: string;
  notes?: string;
  metadata?: Record<string, unknown>;
}
