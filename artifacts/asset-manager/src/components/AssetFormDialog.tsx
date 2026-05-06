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
import { Loader2, Paperclip, X, FileText, Image, Sparkles } from "lucide-react";

interface AssetFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  asset?: Asset | null;
  onSaved: () => void;
  defaultCategory?: AssetCategory;
}

const CATEGORIES: { value: AssetCategory; label: string }[] = [
  { value: "vehicle", label: "Vehicle" },
  { value: "electronics", label: "Electronics" },
  { value: "jewellery", label: "Jewellery" },
  { value: "land", label: "Land" },
];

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

  const [form, setForm] = useState<InsertAsset>({
    name: "",
    category: defaultCategory ?? "vehicle",
    description: "",
    purchase_price: undefined,
    purchase_date: "",
    location: "",
    notes: "",
  });

  // Validation touched state
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const touch = (field: string) => setTouched((t) => ({ ...t, [field]: true }));

  const nameError = touched.name ? validateAssetName(form.name) : null;
  const priceError = touched.price ? validatePurchasePrice(form.purchase_price) : null;
  const dateError = touched.date ? validatePurchaseDate(form.purchase_date ?? "") : null;
  const locationError = touched.location ? validateLocation(form.location ?? "") : null;

  useEffect(() => {
    if (asset) {
      setForm({
        name: asset.name,
        category: asset.category,
        description: asset.description ?? "",
        purchase_price: asset.purchase_price ?? undefined,
        purchase_date: asset.purchase_date ?? "",
        location: asset.location ?? "",
        notes: asset.notes ?? "",
      });
      setExistingBillUrl(
        (asset.metadata as Record<string, unknown>)?.bill_url as string | null ?? null
      );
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
    }
    setBillFile(null);
    setTouched({});
  }, [asset, defaultCategory, open]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    // Mark all fields touched to show any remaining errors
    setTouched({ name: true, price: true, date: true, location: true });

    const errors = [
      validateAssetName(form.name),
      validatePurchasePrice(form.purchase_price),
      validatePurchaseDate(form.purchase_date ?? ""),
      validateLocation(form.location ?? ""),
    ];
    if (errors.some(Boolean)) return;

    setLoading(true);
    setLoadingPhase("saving");

    const existingMeta = (asset?.metadata as Record<string, unknown>) ?? {};

    const payload = {
      name: form.name.trim(),
      category: form.category,
      description: form.description?.trim() || null,
      estimated_value: asset ? asset.estimated_value : 0,
      purchase_price: form.purchase_price ?? null,
      purchase_date: form.purchase_date || null,
      location: form.location?.trim() || null,
      notes: form.notes?.trim() || null,
      metadata: existingMeta,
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
          .update({ metadata: { ...existingMeta, bill_url: billUrl } })
          .eq("id", savedId);
      }
    }

    // Auto AI valuation
    if (savedId) {
      setLoadingPhase("valuing");
      const valuation = await fetchAIValuation({
        category: form.category,
        name: form.name.trim(),
        description: form.description,
        purchase_price: form.purchase_price,
        purchase_date: form.purchase_date,
        location: form.location,
        notes: form.notes,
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
          {/* Asset Name */}
          <div className="space-y-1.5">
            <Label htmlFor="asset-name">Asset Name *</Label>
            <Input
              id="asset-name"
              placeholder="e.g. Toyota Camry 2020"
              value={form.name}
              onChange={(e) => {
                // Strip special characters on the fly
                const v = e.target.value.replace(/[^a-zA-Z0-9\s]/g, "");
                setForm((f) => ({ ...f, name: v }));
                touch("name");
              }}
              className={`h-11 ${nameError ? "border-destructive focus-visible:ring-destructive" : ""}`}
            />
            <FieldError error={nameError} />
          </div>

          {/* Category */}
          <div className="space-y-1.5">
            <Label htmlFor="asset-category">Category *</Label>
            <Select
              value={form.category}
              onValueChange={(v) => setForm((f) => ({ ...f, category: v as AssetCategory }))}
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

          {/* Description */}
          <div className="space-y-1.5">
            <Label htmlFor="asset-description">Description</Label>
            <Textarea
              id="asset-description"
              placeholder="Include make/model, material, weight, area, specs, condition, etc."
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={2}
            />
            <p className="text-xs text-muted-foreground">
              More detail → better AI valuation accuracy
            </p>
          </div>

          {/* Purchase Price + Date */}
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

          {/* Location */}
          <div className="space-y-1.5">
            <Label htmlFor="location">Location</Label>
            <Input
              id="location"
              placeholder="City, State"
              value={form.location ?? ""}
              onChange={(e) => {
                // Only allow letters, numbers, spaces, commas
                const v = e.target.value.replace(/[^a-zA-Z0-9\s,]/g, "");
                setForm((f) => ({ ...f, location: v }));
                touch("location");
              }}
              className={`h-11 ${locationError ? "border-destructive focus-visible:ring-destructive" : ""}`}
            />
            <FieldError error={locationError} />
          </div>

          {/* Notes */}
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

          {/* Bill upload */}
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

          {/* AI notice */}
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
