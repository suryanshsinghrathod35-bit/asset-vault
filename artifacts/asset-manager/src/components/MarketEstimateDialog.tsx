import { useState, useEffect } from "react";
import { supabase, fetchAIValuation } from "@/lib/supabase";
import type { Asset, AIValuationResult } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Loader2, Sparkles, TrendingUp, TrendingDown, Minus, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface MarketEstimateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  asset: Asset | null;
  /** Called after a fresh valuation is saved to DB so parents can re-fetch. */
  onRefreshed?: () => void;
}

function formatINR(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export default function MarketEstimateDialog({
  open,
  onOpenChange,
  asset,
  onRefreshed,
}: MarketEstimateDialogProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AIValuationResult | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Auto-fetch when the dialog opens
  useEffect(() => {
    if (open && asset) {
      setResult(null);
      setSaved(false);
      setError(null);
      handleEstimate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, asset?.id]);

  const handleEstimate = async () => {
    if (!asset) return;
    setLoading(true);
    setResult(null);
    setSaved(false);
    setError(null);

    const data = await fetchAIValuation({
      category: asset.category,
      name: asset.name,
      description: asset.description,
      purchase_date: asset.purchase_date,
      purchase_price: asset.purchase_price,
      location: asset.location,
      notes: asset.notes,
    });

    if (!data) {
      setError("Failed to get AI estimate. Please try again.");
      setLoading(false);
      return;
    }

    setResult(data);

    // Persist the new estimated value to the database
    const { error: dbError } = await supabase
      .from("assets")
      .update({ estimated_value: data.estimated_value })
      .eq("id", asset.id);

    if (dbError) {
      toast({
        title: "Couldn't save to database",
        description: dbError.message,
        variant: "destructive",
      });
    } else {
      setSaved(true);
      onRefreshed?.();
    }

    setLoading(false);
  };

  const handleOpenChange = (o: boolean) => {
    if (!o) {
      setResult(null);
      setSaved(false);
      setError(null);
    }
    onOpenChange(o);
  };

  const confidenceColor =
    result?.confidence === "high"
      ? "text-green-600"
      : result?.confidence === "medium"
      ? "text-yellow-600"
      : "text-orange-500";

  const diffPct =
    result && asset?.purchase_price && asset.purchase_price > 0
      ? ((result.estimated_value - asset.purchase_price) / asset.purchase_price) * 100
      : null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            AI Market Valuation
          </DialogTitle>
          <DialogDescription>
            {asset?.name} — live market estimate powered by Claude AI
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-1">
          {/* Loading */}
          {loading && (
            <div className="rounded-lg border border-border p-8 text-center space-y-3">
              <Loader2 className="w-7 h-7 text-primary animate-spin mx-auto" />
              <p className="text-sm text-muted-foreground">Analysing market conditions…</p>
            </div>
          )}

          {/* Error */}
          {error && !loading && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-center space-y-3">
              <p className="text-sm text-destructive">{error}</p>
              <Button variant="outline" onClick={handleEstimate} className="min-h-[44px]">
                Retry
              </Button>
            </div>
          )}

          {/* Result */}
          {result && !loading && (
            <div className="space-y-4">
              {/* Main value card */}
              <div className="rounded-lg bg-primary/5 border border-primary/20 p-4 text-center">
                <p className="text-xs text-muted-foreground mb-1">Current Market Value</p>
                <p className="text-3xl font-bold text-primary">
                  {formatINR(result.estimated_value)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Range: {formatINR(result.range_low)} – {formatINR(result.range_high)}
                </p>
                {saved && (
                  <div className="flex items-center justify-center gap-1.5 mt-2 text-xs text-emerald-600">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Saved to portfolio
                  </div>
                )}
              </div>

              {/* vs purchase price */}
              {diffPct !== null && asset?.purchase_price && (
                <div
                  className={cn(
                    "flex items-center justify-between rounded-lg border p-3 text-sm",
                    diffPct >= 0
                      ? "border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-800"
                      : "border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-800"
                  )}
                >
                  <span className="text-muted-foreground">
                    vs. Purchase ({formatINR(asset.purchase_price)})
                  </span>
                  <span
                    className={cn(
                      "font-semibold flex items-center gap-1",
                      diffPct >= 0 ? "text-green-600" : "text-red-500"
                    )}
                  >
                    {diffPct >= 0 ? (
                      <TrendingUp className="w-3.5 h-3.5" />
                    ) : (
                      <TrendingDown className="w-3.5 h-3.5" />
                    )}
                    {diffPct >= 0 ? "+" : ""}
                    {diffPct.toFixed(1)}%
                  </span>
                </div>
              )}

              {/* Confidence + reasoning */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground font-medium">Confidence</span>
                  <span className={cn("font-semibold capitalize", confidenceColor)}>
                    {result.confidence}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {result.reasoning}
                </p>
              </div>

              {/* Key factors */}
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

              {/* Refresh button */}
              <Button
                variant="outline"
                className="w-full min-h-[44px]"
                onClick={handleEstimate}
              >
                <Sparkles className="w-3.5 h-3.5 mr-2" />
                Refresh Valuation
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
