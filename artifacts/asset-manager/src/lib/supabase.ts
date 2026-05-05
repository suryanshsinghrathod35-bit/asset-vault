import { createClient } from "@supabase/supabase-js";

const rawUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

if (!rawUrl || !supabaseAnonKey) {
  throw new Error(
    "VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY environment variables are required."
  );
}

// Extract only the origin (https://xxxx.supabase.co)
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
  /**
   * AI-generated current market value. Auto-populated after creation and on
   * each "Refresh Valuation". 0 means not yet estimated.
   */
  estimated_value: number;
  purchase_price: number | null;
  purchase_date: string | null;
  location: string | null;
  notes: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

/**
 * Fields accepted when inserting a new asset.
 * estimated_value is NOT included — it is auto-populated by the AI API.
 */
export interface InsertAsset {
  name: string;
  category: AssetCategory;
  description?: string;
  purchase_price?: number;
  purchase_date?: string;
  location?: string;
  notes?: string;
  metadata?: Record<string, unknown>;
}

export interface AIValuationResult {
  estimated_value: number;
  range_low: number;
  range_high: number;
  reasoning: string;
  confidence: "high" | "medium" | "low";
  factors: string[];
}

/** Shared helper — call /api/estimate-value and return the parsed result. */
export async function fetchAIValuation(asset: {
  category: string;
  name: string;
  description?: string | null;
  purchase_price?: number | null;
  purchase_date?: string | null;
  location?: string | null;
  notes?: string | null;
}): Promise<AIValuationResult | null> {
  try {
    const base = (import.meta.env.BASE_URL as string).replace(/\/$/, "");
    const res = await fetch(`${base}/api/estimate-value`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(asset),
    });
    if (!res.ok) return null;
    return await res.json() as AIValuationResult;
  } catch {
    return null;
  }
}
