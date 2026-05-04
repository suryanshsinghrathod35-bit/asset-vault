import { useState, useEffect } from "react";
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
import { Loader2 } from "lucide-react";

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
    }
  }, [asset, defaultCategory, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);

    const payload = {
      name: form.name,
      category: form.category,
      description: form.description || null,
      estimated_value: form.estimated_value,
      purchase_price: form.purchase_price ?? null,
      purchase_date: form.purchase_date || null,
      location: form.location || null,
      notes: form.notes || null,
      metadata: {},
      user_id: user.id,
    };

    let error;
    if (asset) {
      const { error: e } = await supabase
        .from("assets")
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq("id", asset.id);
      error = e;
    } else {
      const { error: e } = await supabase.from("assets").insert(payload);
      error = e;
    }

    setLoading(false);
    if (error) {
      toast({ title: "Error saving asset", description: error.message, variant: "destructive" });
    } else {
      toast({ title: asset ? "Asset updated" : "Asset added", description: `"${form.name}" has been saved.` });
      onSaved();
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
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
              data-testid="input-asset-name"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="asset-category">Category *</Label>
            <Select
              value={form.category}
              onValueChange={(v) => setForm((f) => ({ ...f, category: v as AssetCategory }))}
            >
              <SelectTrigger id="asset-category" data-testid="select-category">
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
              <Label htmlFor="estimated-value">Estimated Value *</Label>
              <Input
                id="estimated-value"
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={form.estimated_value || ""}
                onChange={(e) => setForm((f) => ({ ...f, estimated_value: parseFloat(e.target.value) || 0 }))}
                required
                data-testid="input-estimated-value"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="purchase-price">Purchase Price</Label>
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
                data-testid="input-purchase-date"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="location">Location</Label>
              <Input
                id="location"
                placeholder="City, Country"
                value={form.location ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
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

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading} data-testid="button-save-asset">
              {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {asset ? "Save Changes" : "Add Asset"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
