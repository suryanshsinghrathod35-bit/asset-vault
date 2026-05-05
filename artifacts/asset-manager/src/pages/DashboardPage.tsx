import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { supabase } from "@/lib/supabase";
import type { Asset } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import AssetFormDialog from "@/components/AssetFormDialog";
import MarketEstimateDialog from "@/components/MarketEstimateDialog";
import PortfolioChart from "@/components/PortfolioChart";
import { Car, Laptop, Gem, MapPin, TrendingUp, Plus, Package, ArrowUpRight, Sparkles } from "lucide-react";

const CATEGORY_CONFIG = {
  vehicle: { label: "Vehicles", icon: Car, color: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-950/30" },
  electronics: { label: "Electronics", icon: Laptop, color: "text-purple-500", bg: "bg-purple-50 dark:bg-purple-950/30" },
  jewellery: { label: "Jewellery", icon: Gem, color: "text-yellow-500", bg: "bg-yellow-50 dark:bg-yellow-950/30" },
  land: { label: "Land", icon: MapPin, color: "text-green-500", bg: "bg-green-50 dark:bg-green-950/30" },
} as const;

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" });
}

function getDisplayName(user: { email?: string | null; user_metadata?: Record<string, unknown> } | null): string {
  if (!user) return "there";
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  if (meta?.full_name && String(meta.full_name).trim()) return String(meta.full_name).trim().split(" ")[0];
  return user.email?.split("@")[0] ?? "there";
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [estimateAsset, setEstimateAsset] = useState<Asset | null>(null);

  const fetchAssets = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from("assets")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    setAssets(data ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchAssets(); }, [user]);

  const totalValue = assets.reduce((sum, a) => sum + a.estimated_value, 0);

  const byCategory = Object.keys(CATEGORY_CONFIG).map((cat) => {
    const items = assets.filter((a) => a.category === cat);
    return {
      category: cat as keyof typeof CATEGORY_CONFIG,
      count: items.length,
      value: items.reduce((s, a) => s + a.estimated_value, 0),
    };
  });

  const recentAssets = assets.slice(0, 5);

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-4 md:space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-foreground">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Welcome back, {getDisplayName(user)}
          </p>
        </div>
        <Button
          onClick={() => setAddOpen(true)}
          className="shrink-0 min-h-[44px]"
          data-testid="button-add-asset"
        >
          <Plus className="w-4 h-4 mr-2" />
          <span className="hidden sm:inline">Add Asset</span>
          <span className="sm:hidden">Add</span>
        </Button>
      </div>

      {/* Summary cards — 1 col on mobile, 2 on sm, 3 on lg */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Portfolio Value</p>
                {loading ? (
                  <Skeleton className="h-8 w-32 mt-1" />
                ) : (
                  <p className="text-2xl font-bold text-foreground mt-0.5 break-all" data-testid="text-total-value">
                    {formatCurrency(totalValue)}
                  </p>
                )}
              </div>
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 shrink-0">
                <TrendingUp className="w-5 h-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Assets</p>
                {loading ? (
                  <Skeleton className="h-8 w-16 mt-1" />
                ) : (
                  <p className="text-2xl font-bold text-foreground mt-0.5" data-testid="text-total-assets">
                    {assets.length}
                  </p>
                )}
              </div>
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 shrink-0">
                <Package className="w-5 h-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="sm:col-span-2 lg:col-span-1">
          <CardContent className="pt-5">
            <p className="text-sm text-muted-foreground mb-3">Assets by Category</p>
            {loading ? (
              <div className="space-y-2">
                {[1, 2].map((i) => <Skeleton key={i} className="h-4 w-full" />)}
              </div>
            ) : (
              <div className="space-y-2">
                {byCategory.filter((c) => c.count > 0).slice(0, 3).map((c) => {
                  const { label, icon: Icon, color } = CATEGORY_CONFIG[c.category];
                  return (
                    <div key={c.category} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <Icon className={`w-4 h-4 ${color}`} />
                        <span className="text-foreground">{label}</span>
                      </div>
                      <span className="text-muted-foreground font-medium">{c.count} item{c.count !== 1 ? "s" : ""}</span>
                    </div>
                  );
                })}
                {byCategory.every((c) => c.count === 0) && (
                  <p className="text-sm text-muted-foreground">No assets yet</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Portfolio breakdown chart */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Portfolio Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <Skeleton className="w-[160px] h-[160px] rounded-full shrink-0" />
              <div className="flex-1 w-full space-y-3">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-4 w-full" />)}
              </div>
            </div>
          ) : (
            <PortfolioChart assets={assets} />
          )}
        </CardContent>
      </Card>

      {/* Category cards — 2 cols always, 4 on lg */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {byCategory.map((c) => {
          const { label, icon: Icon, color, bg } = CATEGORY_CONFIG[c.category];
          return (
            <Card
              key={c.category}
              className="cursor-pointer hover:shadow-md transition-shadow active:scale-[0.98]"
              onClick={() => setLocation(`/assets?category=${c.category}`)}
              data-testid={`card-category-${c.category}`}
            >
              <CardContent className="pt-4 pb-4">
                <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center mb-3`}>
                  <Icon className={`w-4 h-4 ${color}`} />
                </div>
                <p className="text-sm font-medium text-foreground">{label}</p>
                {loading ? (
                  <Skeleton className="h-4 w-16 mt-1" />
                ) : (
                  <>
                    <p className="text-xs text-muted-foreground mt-0.5">{c.count} item{c.count !== 1 ? "s" : ""}</p>
                    <p className="text-sm font-semibold text-foreground mt-1 break-all">{formatCurrency(c.value)}</p>
                  </>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Recent assets */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Recent Assets</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLocation("/assets")}
              className="min-h-[44px]"
              data-testid="link-view-all"
            >
              View all <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="w-9 h-9 rounded-lg shrink-0" />
                  <div className="flex-1 space-y-1">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                  <Skeleton className="h-4 w-20 shrink-0" />
                </div>
              ))}
            </div>
          ) : recentAssets.length === 0 ? (
            <div className="text-center py-8">
              <Package className="w-10 h-10 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No assets yet. Add your first one!</p>
              <Button className="mt-3 min-h-[44px]" size="sm" onClick={() => setAddOpen(true)}>
                <Plus className="w-4 h-4 mr-1" /> Add Asset
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {recentAssets.map((asset) => {
                const { icon: Icon, color, bg } = CATEGORY_CONFIG[asset.category];
                return (
                  <div
                    key={asset.id}
                    className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                    data-testid={`asset-row-${asset.id}`}
                  >
                    <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center shrink-0`}>
                      <Icon className={`w-4 h-4 ${color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{asset.name}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(asset.created_at)}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <div className="text-right">
                        <p className="text-sm font-semibold text-foreground">{formatCurrency(asset.estimated_value)}</p>
                        <Badge variant="secondary" className="text-xs capitalize">{asset.category}</Badge>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 text-muted-foreground hover:text-primary"
                        onClick={() => setEstimateAsset(asset)}
                        title="Get AI estimate"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <AssetFormDialog open={addOpen} onOpenChange={setAddOpen} onSaved={fetchAssets} />
      <MarketEstimateDialog
        open={!!estimateAsset}
        onOpenChange={(o) => { if (!o) setEstimateAsset(null); }}
        asset={estimateAsset}
      />
    </div>
  );
}
