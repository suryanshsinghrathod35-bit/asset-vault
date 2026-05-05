import { useState } from "react";
import type { Asset } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Loader2, Sparkles, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

interface MarketEstimateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  asset: Asset | null;
}

interface EstimateResult {
  estimated_value: number;
  range_low: number;
  range_high: number;
  reasoning: string;
  confidence: "high" | "medium" | "low";
  factors: string[];
}

function formatINR(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}

export default function MarketEstimateDialog({ open, onOpenChange, asset }: MarketEstimateDialogProps) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<EstimateResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleEstimate = async () => {
    if (!asset) return;
    setLoading(true);
    setResult(null);
    setError(null);
    try {
      const base = import.meta.env.BASE_URL.replace(/\/$/, "");
      const res = await fetch(`${base}/api/estimate-value`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: asset.category,
          name: asset.name,
          description: asset.description,
          purchase_date: asset.purchase_date,
          purchase_price: asset.purchase_price,
          location: asset.location,
          notes: asset.notes,
          metadata: asset.metadata,
        }),
      });
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(txt || "Failed to get estimate");
      }
      const data = await res.json() as EstimateResult;
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenChange = (o: boolean) => {
    if (!o) { setResult(null); setError(null); }
    onOpenChange(o);
  };

  const confidenceColor = result
    ? result.confidence === "high" ? "text-green-600" : result.confidence === "medium" ? "text-yellow-600" : "text-orange-500"
    : "";

  const diffPct = result && asset?.purchase_price
    ? ((result.estimated_value - asset.purchase_price) / asset.purchase_price) * 100
    : null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            AI Market Estimate
          </DialogTitle>
          <DialogDescription>
            {asset?.name} — get a live market rate estimate powered by Claude AI
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-1">
          {!result && !loading && !error && (
            <div className="rounded-lg border border-dashed border-border p-5 text-center space-y-3">
              <Sparkles className="w-8 h-8 text-muted-foreground/40 mx-auto" />
              <p className="text-sm text-muted-foreground">
                Claude will analyse asset details including category, age, location, and market trends to give you a current estimated market value in Indian Rupees.
              </p>
              <Button onClick={handleEstimate} className="w-full">
                <Sparkles className="w-4 h-4 mr-2" />
                Get AI Estimate
              </Button>
            </div>
          )}

          {loading && (
            <div className="rounded-lg border border-border p-8 text-center space-y-3">
              <Loader2 className="w-7 h-7 text-primary animate-spin mx-auto" />
              <p className="text-sm text-muted-foreground">Analysing market conditions…</p>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-center space-y-3">
              <p className="text-sm text-destructive">{error}</p>
              <Button variant="outline" onClick={handleEstimate}>Retry</Button>
            </div>
          )}

          {result && (
            <div className="space-y-4">
              <div className="rounded-lg bg-primary/5 border border-primary/20 p-4 text-center">
                <p className="text-xs text-muted-foreground mb-1">Estimated Market Value</p>
                <p className="text-3xl font-bold text-primary">{formatINR(result.estimated_value)}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Range: {formatINR(result.range_low)} – {formatINR(result.range_high)}
                </p>
              </div>

              {diffPct !== null && asset?.purchase_price && (
                <div className={cn(
                  "flex items-center justify-between rounded-lg border p-3 text-sm",
                  diffPct >= 0 ? "border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-800" : "border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-800"
                )}>
                  <span className="text-muted-foreground">vs. Purchase Price ({formatINR(asset.purchase_price)})</span>
                  <span className={cn("font-semibold flex items-center gap-1", diffPct >= 0 ? "text-green-600" : "text-red-500")}>
                    {diffPct >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                    {diffPct >= 0 ? "+" : ""}{diffPct.toFixed(1)}%
                  </span>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground font-medium">Confidence</span>
                  <span className={cn("font-semibold capitalize", confidenceColor)}>
                    {result.confidence}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">{result.reasoning}</p>
              </div>

              {result.factors.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">Key Factors</p>
                  <ul className="space-y-1">
                    {result.factors.map((f, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                        <Minus className="w-3 h-3 mt-0.5 shrink-0 text-primary" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <Button variant="outline" className="w-full" onClick={handleEstimate}>
                <Sparkles className="w-3.5 h-3.5 mr-2" />
                Refresh Estimate
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
