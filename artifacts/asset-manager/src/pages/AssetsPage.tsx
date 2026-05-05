import { useEffect, useState } from "react";
import { useSearch } from "wouter";
import { supabase } from "@/lib/supabase";
import type { Asset, AssetCategory } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import AssetFormDialog from "@/components/AssetFormDialog";
import MarketEstimateDialog from "@/components/MarketEstimateDialog";
import { Car, Laptop, Gem, MapPin, Plus, Search, Pencil, Trash2, Package, CalendarDays, MapPinned, Sparkles, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

const CATEGORY_CONFIG = {
  vehicle: { label: "Vehicles", icon: Car, color: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-950/30" },
  electronics: { label: "Electronics", icon: Laptop, color: "text-purple-500", bg: "bg-purple-50 dark:bg-purple-950/30" },
  jewellery: { label: "Jewellery", icon: Gem, color: "text-yellow-500", bg: "bg-yellow-50 dark:bg-yellow-950/30" },
  land: { label: "Land", icon: MapPin, color: "text-green-500", bg: "bg-green-50 dark:bg-green-950/30" },
} as const;

const FILTERS: { value: AssetCategory | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "vehicle", label: "Vehicles" },
  { value: "electronics", label: "Electronics" },
  { value: "jewellery", label: "Jewellery" },
  { value: "land", label: "Land" },
];

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}

function formatDate(dateStr: string | null) {
  if (!dateStr) return null;
  return new Date(dateStr).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" });
}

export default function AssetsPage() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const urlCategory = params.get("category") as AssetCategory | null;

  const { user } = useAuth();
  const { toast } = useToast();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<AssetCategory | "all">(urlCategory ?? "all");
  const [addOpen, setAddOpen] = useState(false);
  const [editAsset, setEditAsset] = useState<Asset | null>(null);
  const [deleteAsset, setDeleteAsset] = useState<Asset | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [estimateAsset, setEstimateAsset] = useState<Asset | null>(null);

  useEffect(() => {
    if (urlCategory) setActiveFilter(urlCategory);
  }, [urlCategory]);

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

  const handleDelete = async () => {
    if (!deleteAsset) return;
    setDeleting(true);
    const { error } = await supabase.from("assets").delete().eq("id", deleteAsset.id);
    setDeleting(false);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Asset deleted", description: `"${deleteAsset.name}" has been removed.` });
      setDeleteAsset(null);
      fetchAssets();
    }
  };

  const filtered = assets.filter((a) => {
    const matchesCat = activeFilter === "all" || a.category === activeFilter;
    const matchesQuery =
      query.trim() === "" ||
      a.name.toLowerCase().includes(query.toLowerCase()) ||
      (a.description ?? "").toLowerCase().includes(query.toLowerCase()) ||
      (a.location ?? "").toLowerCase().includes(query.toLowerCase());
    return matchesCat && matchesQuery;
  });

  const totalFiltered = filtered.reduce((sum, a) => sum + a.estimated_value, 0);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Assets</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {loading ? "Loading..." : `${filtered.length} asset${filtered.length !== 1 ? "s" : ""} · ${formatCurrency(totalFiltered)} total`}
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)} data-testid="button-add-asset">
          <Plus className="w-4 h-4 mr-2" />
          Add Asset
        </Button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setActiveFilter(f.value)}
            className={cn(
              "px-3 py-1.5 rounded-full text-sm font-medium transition-colors",
              activeFilter === f.value
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
            )}
            data-testid={`filter-${f.value}`}
          >
            {f.label}
          </button>
        ))}
        <div className="flex-1 min-w-[160px] relative ml-auto max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input
            type="search"
            placeholder="Search assets..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9 h-9"
            data-testid="input-search"
          />
        </div>
      </div>

      {/* Assets grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i}>
              <CardContent className="pt-4 pb-4 space-y-3">
                <div className="flex items-center gap-3">
                  <Skeleton className="w-9 h-9 rounded-lg" />
                  <div className="flex-1 space-y-1">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
                <Skeleton className="h-5 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <Package className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-sm font-medium text-foreground">No assets found</p>
          <p className="text-sm text-muted-foreground mt-1">
            {query ? "Try a different search term" : "Add your first asset to get started"}
          </p>
          {!query && (
            <Button className="mt-4" onClick={() => setAddOpen(true)} data-testid="button-add-first">
              <Plus className="w-4 h-4 mr-1" /> Add Asset
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((asset) => {
            const { icon: Icon, color, bg, label } = CATEGORY_CONFIG[asset.category];
            const gain =
              asset.purchase_price != null
                ? ((asset.estimated_value - asset.purchase_price) / asset.purchase_price) * 100
                : null;
            const billUrl = (asset.metadata as Record<string, unknown>)?.bill_url as string | undefined;
            return (
              <Card key={asset.id} className="hover:shadow-md transition-shadow" data-testid={`card-asset-${asset.id}`}>
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center shrink-0`}>
                        <Icon className={`w-4 h-4 ${color}`} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate max-w-[140px]">{asset.name}</p>
                        <Badge variant="secondary" className="text-xs capitalize mt-0.5">{label}</Badge>
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button
                        onClick={() => setEstimateAsset(asset)}
                        className="p-1.5 rounded-md hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                        data-testid={`button-estimate-${asset.id}`}
                        title="AI Market Estimate"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setEditAsset(asset)}
                        className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        data-testid={`button-edit-${asset.id}`}
                        title="Edit asset"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteAsset(asset)}
                        className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                        data-testid={`button-delete-${asset.id}`}
                        title="Delete asset"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {asset.description && (
                    <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{asset.description}</p>
                  )}

                  <div className="border-t border-border pt-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Est. Value</span>
                      <span className="text-sm font-bold text-foreground">{formatCurrency(asset.estimated_value)}</span>
                    </div>
                    {asset.purchase_price != null && (
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">Purchase Price</span>
                        <span className="text-xs text-muted-foreground">{formatCurrency(asset.purchase_price)}</span>
                      </div>
                    )}
                    {gain != null && (
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">Gain / Loss</span>
                        <span className={cn("text-xs font-medium", gain >= 0 ? "text-green-600" : "text-red-500")}>
                          {gain >= 0 ? "+" : ""}{gain.toFixed(1)}%
                        </span>
                      </div>
                    )}
                  </div>

                  {(asset.location || asset.purchase_date || billUrl) && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {asset.location && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPinned className="w-3 h-3" />
                          {asset.location}
                        </div>
                      )}
                      {asset.purchase_date && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <CalendarDays className="w-3 h-3" />
                          {formatDate(asset.purchase_date)}
                        </div>
                      )}
                      {billUrl && (
                        <a
                          href={billUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-xs text-primary hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <FileText className="w-3 h-3" />
                          Bill
                        </a>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <AssetFormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onSaved={fetchAssets}
        defaultCategory={activeFilter !== "all" ? activeFilter : undefined}
      />
      <AssetFormDialog
        open={!!editAsset}
        onOpenChange={(o) => { if (!o) setEditAsset(null); }}
        asset={editAsset}
        onSaved={fetchAssets}
      />
      <MarketEstimateDialog
        open={!!estimateAsset}
        onOpenChange={(o) => { if (!o) setEstimateAsset(null); }}
        asset={estimateAsset}
      />

      <AlertDialog open={!!deleteAsset} onOpenChange={(o) => { if (!o) setDeleteAsset(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Asset</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>"{deleteAsset?.name}"</strong>? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
              data-testid="button-confirm-delete"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
