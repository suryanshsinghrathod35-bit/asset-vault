import { useState, useEffect, useRef } from "react";
import { supabase, fetchAIValuation } from "@/lib/supabase";
import type { Asset, InsertAsset, AssetCategory } from "@/lib/supabase";
import {
  validateAssetName,
  validatePurchasePrice,
  validatePurchaseDate,
  validateLocation,
} from "@/lib/validation";
import { FieldError } from "@/components/ui/field-error";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Paperclip, X, FileText, Image, Sparkles, MapPin, Gem } from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────────────

interface AssetFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  asset?: Asset | null;
  onSaved: () => void;
  defaultCategory?: AssetCategory;
}

interface LandFields {
  land_size_sqft: string;
  land_type: string;
}

interface JewelleryFields {
  metal_type: string;
  purity: string;
  weight_grams: string;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const CATEGORIES: { value: AssetCategory; label: string }[] = [
  { value: "vehicle", label: "Vehicle" },
  { value: "electronics", label: "Electronics" },
  { value: "jewellery", label: "Jewellery" },
  { value: "land", label: "Land" },
];

const LAND_TYPES = ["Residential", "Commercial", "Agricultural", "Industrial"];
const METAL_TYPES = ["Gold", "Silver", "Platinum", "Diamond", "Other"];
const GOLD_PURITIES = ["24K", "22K", "18K", "14K"];

// ── Sub-components ────────────────────────────────────────────────────────────

function FilePreview({ file, onRemove }: { file: File; onRemove: () => void }) {
  const isImage = file.type.startsWith("image/");
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs">
      {isImage ? (
        <Image className="w-3.5 h-3.5 text-blue-500 shrink-0" />
      ) : (
        <FileText className="w-3.5 h-3.5 text-red-500 shrink-0" />
      )}
      <span className="flex-1 min-w-0 truncate text-foreground">{file.name}</span>
      <span className="text-muted-foreground shrink-0">
        {(file.size / 1024).toFixed(0)} KB
      </span>
      <button
        type="button"
        onClick={onRemove}
        className="shrink-0 text-muted-foreground hover:text-destructive transition-colors"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

// ── AssetFormDialog ───────────────────────────────────────────────────────────

export default function AssetFormDialog({
  open,
  onOpenChange,
  asset,
  onSaved,
  defaultCategory,
}: AssetFormDialogProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [loadingPhase, setLoadingPhase] = useState<"saving" | "valuing">("saving");
  const [billFile, setBillFile] = useState<File | null>(null);
  const [existingBillUrl, setExistingBillUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Core form ──────────────────────────────────────────────────────────────
  const [form, setForm] = useState<InsertAsset>({
    name: "",
    category: defaultCategory ?? "vehicle",
    description: "",
    purchase_price: undefined,
    purchase_date: "",
    location: "",
    notes: "",
  });

  // ── Land-specific fields ───────────────────────────────────────────────────
  const [landFields, setLandFields] = useState<LandFields>({
    land_size_sqft: "",
    land_type: "",
  });

  // ── Jewellery-specific fields ──────────────────────────────────────────────
  const [jewelleryFields, setJewelleryFields] = useState<JewelleryFields>({
    metal_type: "",
    purity: "",
    weight_grams: "",
  });

  // ── Validation ─────────────────────────────────────────────────────────────
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const touch = (field: string) => setTouched((t) => ({ ...t, [field]: true }));

  const nameError = touched.name ? validateAssetName(form.name) : null;
  const priceError = touched.price ? validatePurchasePrice(form.purchase_price) : null;
  const dateError = touched.date ? validatePurchaseDate(form.purchase_date ?? "") : null;
  const locationError = touched.location ? validateLocation(form.location ?? "") : null;
  const landSizeError =
    touched.landSize && landFields.land_size_sqft
      ? isNaN(Number(landFields.land_size_sqft)) || Number(landFields.land_size_sqft) <= 0
        ? "Please enter a valid size greater than 0"
        : null
      : null;
  const weightError =
    touched.weight && jewelleryFields.weight_grams
      ? isNaN(Number(jewelleryFields.weight_grams)) || Number(jewelleryFields.weight_grams) <= 0
        ? "Please enter a valid weight greater than 0"
        : null
      : null;

  // ── Load existing asset data ───────────────────────────────────────────────
  useEffect(() => {
    if (asset) {
      const meta = (asset.metadata ?? {}) as Record<string, unknown>;
      setForm({
        name: asset.name,
        category: asset.category,
        description: asset.description ?? "",
        purchase_price: asset.purchase_price ?? undefined,
        purchase_date: asset.purchase_date ?? "",
        location: asset.location ?? "",
        notes: asset.notes ?? "",
      });
      setExistingBillUrl((meta.bill_url as string | null) ?? null);

      if (asset.category === "land") {
        setLandFields({
          land_size_sqft: meta.land_size_sqft != null ? String(meta.land_size_sqft) : "",
          land_type: (meta.land_type as string) ?? "",
        });
      } else {
        setLandFields({ land_size_sqft: "", land_type: "" });
      }

      if (asset.category === "jewellery") {
        setJewelleryFields({
          metal_type: (meta.metal_type as string) ?? "",
          purity: (meta.purity as string) ?? "",
          weight_grams: meta.weight_grams != null ? String(meta.weight_grams) : "",
        });
      } else {
        setJewelleryFields({ metal_type: "", purity: "", weight_grams: "" });
      }
    } else {
      setForm({
        name: "",
        category: defaultCategory ?? "vehicle",
        description: "",
        purchase_price: undefined,
        purchase_date: "",
        location: "",
        notes: "",
      });
      setExistingBillUrl(null);
      setLandFields({ land_size_sqft: "", land_type: "" });
      setJewelleryFields({ metal_type: "", purity: "", weight_grams: "" });
    }
    setBillFile(null);
    setTouched({});
  }, [asset, defaultCategory, open]);

  // Reset purity when metal type changes away from Gold
  useEffect(() => {
    if (jewelleryFields.metal_type !== "Gold") {
      setJewelleryFields((j) => ({ ...j, purity: "" }));
    }
  }, [jewelleryFields.metal_type]);

  // ── Bill upload ────────────────────────────────────────────────────────────
  const uploadBill = async (assetId: string): Promise<string | null> => {
    if (!billFile || !user) return null;
    const ext = billFile.name.split(".").pop() ?? "bin";
    const path = `${user.id}/${assetId}/bill.${ext}`;
    const { error } = await supabase.storage
      .from("asset-bills")
      .upload(path, billFile, { upsert: true });
    if (error) {
      toast({ title: "Bill upload failed", description: error.message, variant: "destructive" });
      return null;
    }
    const { data } = supabase.storage.from("asset-bills").getPublicUrl(path);
    return data.publicUrl;
  };

  // ── Submit ─────────────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setTouched({ name: true, price: true, date: true, location: true, landSize: true, weight: true });

    const errors = [
      validateAssetName(form.name),
      validatePurchasePrice(form.purchase_price),
      validatePurchaseDate(form.purchase_date ?? ""),
      validateLocation(form.location ?? ""),
    ];
    if (errors.some(Boolean)) return;
    if (landSizeError || weightError) return;

    setLoading(true);
    setLoadingPhase("saving");

    const existingMeta = (asset?.metadata as Record<string, unknown>) ?? {};

    // Merge category-specific fields into metadata
    const categoryMeta: Record<string, unknown> =
      form.category === "land"
        ? {
            land_size_sqft: landFields.land_size_sqft
              ? Number(landFields.land_size_sqft)
              : null,
            land_type: landFields.land_type || null,
          }
        : form.category === "jewellery"
        ? {
            metal_type: jewelleryFields.metal_type || null,
            purity:
              jewelleryFields.metal_type === "Gold" ? jewelleryFields.purity || null : null,
            weight_grams: jewelleryFields.weight_grams
              ? Number(jewelleryFields.weight_grams)
              : null,
          }
        : {};

    const mergedMeta = { ...existingMeta, ...categoryMeta };

    const payload = {
      name: form.name.trim(),
      category: form.category,
      description: form.description?.trim() || null,
      estimated_value: asset ? asset.estimated_value : 0,
      purchase_price: form.purchase_price ?? null,
      purchase_date: form.purchase_date || null,
      location: form.location?.trim() || null,
      notes: form.notes?.trim() || null,
      metadata: mergedMeta,
      user_id: user.id,
    };

    let error: { message: string } | null;
    let savedId = asset?.id;

    if (asset) {
      const { error: e } = await supabase
        .from("assets")
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq("id", asset.id);
      error = e;
    } else {
      const { data: inserted, error: e } = await supabase
        .from("assets")
        .insert(payload)
        .select("id")
        .single();
      error = e;
      savedId = inserted?.id;
    }

    if (error) {
      setLoading(false);
      toast({ title: "Error saving asset", description: error.message, variant: "destructive" });
      return;
    }

    // Upload bill
    if (billFile && savedId) {
      const billUrl = await uploadBill(savedId);
      if (billUrl) {
        await supabase
          .from("assets")
          .update({ metadata: { ...mergedMeta, bill_url: billUrl } })
          .eq("id", savedId);
      }
    }

    // Auto AI valuation — include extra category fields
    if (savedId) {
      setLoadingPhase("valuing");
      const extra =
        form.category === "land"
          ? {
              land_size_sqft: landFields.land_size_sqft
                ? Number(landFields.land_size_sqft)
                : null,
              land_type: landFields.land_type || null,
            }
          : form.category === "jewellery"
          ? {
              metal_type: jewelleryFields.metal_type || null,
              purity:
                jewelleryFields.metal_type === "Gold"
                  ? jewelleryFields.purity || null
                  : null,
              weight_grams: jewelleryFields.weight_grams
                ? Number(jewelleryFields.weight_grams)
                : null,
            }
          : {};

      const valuation = await fetchAIValuation({
        category: form.category,
        name: form.name.trim(),
        description: form.description,
        purchase_price: form.purchase_price,
        purchase_date: form.purchase_date,
        location: form.location,
        notes: form.notes,
        extra,
      });
      if (valuation) {
        await supabase
          .from("assets")
          .update({ estimated_value: valuation.estimated_value })
          .eq("id", savedId);
      }
    }

    setLoading(false);
    toast({
      title: asset ? "Asset updated" : "Asset added",
      description: `"${form.name.trim()}" saved with AI valuation.`,
    });
    onSaved();
    onOpenChange(false);
  };

  const buttonLabel = loading
    ? loadingPhase === "saving"
      ? "Saving…"
      : "Getting AI value…"
    : asset
    ? "Save Changes"
    : "Add Asset";

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={[
          "max-md:!fixed max-md:!inset-0 max-md:!left-0 max-md:!top-0",
          "max-md:!translate-x-0 max-md:!translate-y-0",
          "max-md:!w-full max-md:!max-w-none",
          "max-md:!h-dvh max-md:!max-h-none",
          "max-md:!rounded-none max-md:!border-0",
          "max-md:overflow-y-auto",
          "md:max-w-md md:max-h-[90vh] md:overflow-y-auto",
        ].join(" ")}
      >
        <DialogHeader>
          <DialogTitle>{asset ? "Edit Asset" : "Add New Asset"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1" noValidate>
          {/* ── Asset Name ── */}
          <div className="space-y-1.5">
            <Label htmlFor="asset-name">Asset Name *</Label>
            <Input
              id="asset-name"
              placeholder="e.g. Toyota Camry 2020"
              value={form.name}
              onChange={(e) => {
                const v = e.target.value.replace(/[^a-zA-Z0-9\s]/g, "");
                setForm((f) => ({ ...f, name: v }));
                touch("name");
              }}
              className={`h-11 ${nameError ? "border-destructive focus-visible:ring-destructive" : ""}`}
            />
            <FieldError error={nameError} />
          </div>

          {/* ── Category ── */}
          <div className="space-y-1.5">
            <Label htmlFor="asset-category">Category *</Label>
            <Select
              value={form.category}
              onValueChange={(v) => {
                setForm((f) => ({ ...f, category: v as AssetCategory }));
                // Reset category-specific fields on category change
                setLandFields({ land_size_sqft: "", land_type: "" });
                setJewelleryFields({ metal_type: "", purity: "", weight_grams: "" });
              }}
            >
              <SelectTrigger id="asset-category" className="h-11">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* ── LAND extra fields ── */}
          {form.category === "land" && (
            <div className="rounded-lg border border-green-200 bg-green-50/50 dark:bg-green-950/20 dark:border-green-800 p-3 space-y-3">
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-green-600 shrink-0" />
                <span className="text-xs font-semibold text-green-700 dark:text-green-400">
                  Land Details
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Land Size */}
                <div className="space-y-1.5">
                  <Label htmlFor="land-size">Size (sq. ft.)</Label>
                  <Input
                    id="land-size"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="e.g. 2400"
                    value={landFields.land_size_sqft}
                    onChange={(e) => {
                      setLandFields((l) => ({ ...l, land_size_sqft: e.target.value }));
                      touch("landSize");
                    }}
                    className={`h-11 ${landSizeError ? "border-destructive focus-visible:ring-destructive" : ""}`}
                  />
                  <FieldError error={landSizeError} />
                </div>

                {/* Land Type */}
                <div className="space-y-1.5">
                  <Label htmlFor="land-type">Land Type</Label>
                  <Select
                    value={landFields.land_type}
                    onValueChange={(v) =>
                      setLandFields((l) => ({ ...l, land_type: v }))
                    }
                  >
                    <SelectTrigger id="land-type" className="h-11">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {LAND_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Size and type are used by AI for accurate per sq. ft. pricing
              </p>
            </div>
          )}

          {/* ── JEWELLERY extra fields ── */}
          {form.category === "jewellery" && (
            <div className="rounded-lg border border-yellow-200 bg-yellow-50/50 dark:bg-yellow-950/20 dark:border-yellow-800 p-3 space-y-3">
              <div className="flex items-center gap-2">
                <Gem className="w-3.5 h-3.5 text-yellow-600 shrink-0" />
                <span className="text-xs font-semibold text-yellow-700 dark:text-yellow-400">
                  Jewellery Details
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Metal Type */}
                <div className="space-y-1.5">
                  <Label htmlFor="metal-type">Metal Type</Label>
                  <Select
                    value={jewelleryFields.metal_type}
                    onValueChange={(v) =>
                      setJewelleryFields((j) => ({ ...j, metal_type: v }))
                    }
                  >
                    <SelectTrigger id="metal-type" className="h-11">
                      <SelectValue placeholder="Select metal" />
                    </SelectTrigger>
                    <SelectContent>
                      {METAL_TYPES.map((m) => (
                        <SelectItem key={m} value={m}>
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Weight */}
                <div className="space-y-1.5">
                  <Label htmlFor="weight-grams">Weight (grams)</Label>
                  <Input
                    id="weight-grams"
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="e.g. 10.5"
                    value={jewelleryFields.weight_grams}
                    onChange={(e) => {
                      setJewelleryFields((j) => ({ ...j, weight_grams: e.target.value }));
                      touch("weight");
                    }}
                    className={`h-11 ${weightError ? "border-destructive focus-visible:ring-destructive" : ""}`}
                  />
                  <FieldError error={weightError} />
                </div>
              </div>

              {/* Purity — only for Gold */}
              {jewelleryFields.metal_type === "Gold" && (
                <div className="space-y-1.5">
                  <Label htmlFor="purity">Gold Purity</Label>
                  <Select
                    value={jewelleryFields.purity}
                    onValueChange={(v) =>
                      setJewelleryFields((j) => ({ ...j, purity: v }))
                    }
                  >
                    <SelectTrigger id="purity" className="h-11">
                      <SelectValue placeholder="Select purity" />
                    </SelectTrigger>
                    <SelectContent>
                      {GOLD_PURITIES.map((p) => (
                        <SelectItem key={p} value={p}>
                          {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <p className="text-xs text-muted-foreground">
                Metal type, purity and weight let AI calculate value from live market rates
              </p>
            </div>
          )}

          {/* ── Description ── */}
          <div className="space-y-1.5">
            <Label htmlFor="asset-description">Description</Label>
            <Textarea
              id="asset-description"
              placeholder="Include make/model, material, specs, condition, etc."
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={2}
            />
            <p className="text-xs text-muted-foreground">
              More detail → better AI valuation accuracy
            </p>
          </div>

          {/* ── Purchase Price + Date ── */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="purchase-price">Purchase Price (₹)</Label>
              <Input
                id="purchase-price"
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={form.purchase_price ?? ""}
                onChange={(e) => {
                  const raw = e.target.value;
                  const v = raw === "" ? undefined : Math.abs(parseFloat(raw)) || 0;
                  setForm((f) => ({ ...f, purchase_price: v }));
                  touch("price");
                }}
                className={`h-11 ${priceError ? "border-destructive focus-visible:ring-destructive" : ""}`}
              />
              <FieldError error={priceError} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="purchase-date">Purchase Date</Label>
              <Input
                id="purchase-date"
                type="date"
                max={new Date().toISOString().split("T")[0]}
                value={form.purchase_date ?? ""}
                onChange={(e) => {
                  setForm((f) => ({ ...f, purchase_date: e.target.value }));
                  touch("date");
                }}
                className={`h-11 ${dateError ? "border-destructive focus-visible:ring-destructive" : ""}`}
              />
              <FieldError error={dateError} />
            </div>
          </div>

          {/* ── Location ── */}
          <div className="space-y-1.5">
            <Label htmlFor="location">Location</Label>
            <Input
              id="location"
              placeholder="City, State"
              value={form.location ?? ""}
              onChange={(e) => {
                const v = e.target.value.replace(/[^a-zA-Z0-9\s,]/g, "");
                setForm((f) => ({ ...f, location: v }));
                touch("location");
              }}
              className={`h-11 ${locationError ? "border-destructive focus-visible:ring-destructive" : ""}`}
            />
            <FieldError error={locationError} />
          </div>

          {/* ── Notes ── */}
          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              placeholder="Any additional notes"
              value={form.notes ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              rows={2}
            />
          </div>

          {/* ── Bill upload ── */}
          <div className="space-y-1.5">
            <Label>Bill / Receipt</Label>
            {existingBillUrl && !billFile && (
              <a
                href={existingBillUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-xs text-primary underline underline-offset-2"
              >
                <FileText className="w-3.5 h-3.5" />
                View existing bill
              </a>
            )}
            {billFile ? (
              <FilePreview file={billFile} onRemove={() => setBillFile(null)} />
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors min-h-[44px]"
              >
                <Paperclip className="w-4 h-4" />
                {existingBillUrl ? "Replace bill (image or PDF)" : "Attach bill (image or PDF)"}
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              className="hidden"
              onChange={(e) => setBillFile(e.target.files?.[0] ?? null)}
            />
            <p className="text-xs text-muted-foreground">Accepted: JPG, PNG, PDF (max 10 MB)</p>
          </div>

          {/* ── AI notice ── */}
          <div className="flex items-start gap-2 rounded-lg bg-primary/5 border border-primary/20 px-3 py-2.5">
            <Sparkles className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" />
            <p className="text-xs text-muted-foreground leading-relaxed">
              Current market value will be estimated automatically by Claude AI after saving.
            </p>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
              className="min-h-[44px]"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="min-h-[44px]">
              {loading && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              {buttonLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
