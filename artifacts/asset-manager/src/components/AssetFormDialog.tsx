import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import type { Asset, InsertAsset, AssetCategory } from "@/lib/supabase";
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
import { Loader2, Paperclip, X, FileText, Image } from "lucide-react";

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
  const [billFile, setBillFile] = useState<File | null>(null);
  const [existingBillUrl, setExistingBillUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<InsertAsset>({
    name: "",
    category: defaultCategory ?? "vehicle",
    description: "",
    estimated_value: 0,
    purchase_price: undefined,
    purchase_date: "",
    location: "",
    notes: "",
  });

  useEffect(() => {
    if (asset) {
      setForm({
        name: asset.name,
        category: asset.category,
        description: asset.description ?? "",
        estimated_value: asset.estimated_value,
        purchase_price: asset.purchase_price ?? undefined,
        purchase_date: asset.purchase_date ?? "",
        location: asset.location ?? "",
        notes: asset.notes ?? "",
      });
      setExistingBillUrl((asset.metadata as Record<string, unknown>)?.bill_url as string | null ?? null);
    } else {
      setForm({
        name: "",
        category: defaultCategory ?? "vehicle",
        description: "",
        estimated_value: 0,
        purchase_price: undefined,
        purchase_date: "",
        location: "",
        notes: "",
      });
      setExistingBillUrl(null);
    }
    setBillFile(null);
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
    setLoading(true);

    const metadata: Record<string, unknown> = {
      ...(((asset?.metadata as Record<string, unknown>) ?? {})),
    };

    const payload = {
      name: form.name,
      category: form.category,
      description: form.description || null,
      estimated_value: form.estimated_value,
      purchase_price: form.purchase_price ?? null,
      purchase_date: form.purchase_date || null,
      location: form.location || null,
      notes: form.notes || null,
      metadata,
      user_id: user.id,
    };

    let error;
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

    if (billFile && savedId) {
      const billUrl = await uploadBill(savedId);
      if (billUrl) {
        await supabase
          .from("assets")
          .update({ metadata: { ...metadata, bill_url: billUrl } })
          .eq("id", savedId);
      }
    }

    setLoading(false);
    toast({ title: asset ? "Asset updated" : "Asset added", description: `"${form.name}" has been saved.` });
    onSaved();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/*
        Mobile (<768px): full-screen sheet — override Radix centering via !important utilities.
        Tablet/Desktop (≥768px): centred modal, max-w-md, scrollable.
      */}
      <DialogContent
        className={[
          // ── Mobile full-screen ──
          "max-md:!fixed max-md:!inset-0 max-md:!left-0 max-md:!top-0",
          "max-md:!translate-x-0 max-md:!translate-y-0",
          "max-md:!w-full max-md:!max-w-none",
          "max-md:!h-dvh max-md:!max-h-none",
          "max-md:!rounded-none max-md:!border-0",
          "max-md:overflow-y-auto",
          // ── Tablet / Desktop centred modal ──
          "md:max-w-md md:max-h-[90vh] md:overflow-y-auto",
        ].join(" ")}
      >
        <DialogHeader>
          <DialogTitle>{asset ? "Edit Asset" : "Add New Asset"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div className="space-y-1.5">
            <Label htmlFor="asset-name">Asset Name *</Label>
            <Input
              id="asset-name"
              placeholder="e.g. Toyota Camry 2020"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              required
              className="h-11"
              data-testid="input-asset-name"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="asset-category">Category *</Label>
            <Select
              value={form.category}
              onValueChange={(v) => setForm((f) => ({ ...f, category: v as AssetCategory }))}
            >
              <SelectTrigger id="asset-category" className="h-11" data-testid="select-category">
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

          <div className="space-y-1.5">
            <Label htmlFor="asset-description">Description</Label>
            <Textarea
              id="asset-description"
              placeholder="Brief description of the asset"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={2}
              data-testid="input-asset-description"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="estimated-value">Est. Value (₹) *</Label>
              <Input
                id="estimated-value"
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={form.estimated_value || ""}
                onChange={(e) => setForm((f) => ({ ...f, estimated_value: parseFloat(e.target.value) || 0 }))}
                required
                className="h-11"
                data-testid="input-estimated-value"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="purchase-price">Buy Price (₹)</Label>
              <Input
                id="purchase-price"
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={form.purchase_price ?? ""}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    purchase_price: e.target.value ? parseFloat(e.target.value) : undefined,
                  }))
                }
                className="h-11"
                data-testid="input-purchase-price"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="purchase-date">Purchase Date</Label>
              <Input
                id="purchase-date"
                type="date"
                value={form.purchase_date ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, purchase_date: e.target.value }))}
                className="h-11"
                data-testid="input-purchase-date"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="location">Location</Label>
              <Input
                id="location"
                placeholder="City, State"
                value={form.location ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                className="h-11"
                data-testid="input-location"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              placeholder="Any additional notes"
              value={form.notes ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              rows={2}
              data-testid="input-notes"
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
              data-testid="input-bill"
            />
            <p className="text-xs text-muted-foreground">Accepted: JPG, PNG, PDF (max 10 MB)</p>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="min-h-[44px]"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="min-h-[44px]"
              data-testid="button-save-asset"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {asset ? "Save Changes" : "Add Asset"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
