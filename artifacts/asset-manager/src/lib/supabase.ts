import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY environment variables are required."
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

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
