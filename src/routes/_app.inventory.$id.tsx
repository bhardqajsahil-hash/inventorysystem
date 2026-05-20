import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { friendlyErrorMessage, parseVariantName } from "@/lib/supabase-compat";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Boxes, Minus, Plus, QrCode } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/inventory/$id")({
  component: InventoryDetailPage,
});

type Variant = {
  id: string;
  inventory_id: string;
  size: string | null;
  color: string | null;
  material: string | null;
  quantity: number;
};

type InventoryItem = {
  id: string;
  category: string;
  product_type: string;
  quantity: number;
  unit: string;
  created_at: string;
  inventory_variants: Variant[];
};

const COLOR_SWATCHES: Record<string, string> = {
  black: "#111827",
  white: "#ffffff",
  red: "#dc2626",
  blue: "#2563eb",
  navy: "#1e3a8a",
  green: "#16a34a",
  olive: "#708238",
  yellow: "#eab308",
  orange: "#f97316",
  purple: "#9333ea",
  pink: "#ec4899",
  brown: "#92400e",
  grey: "#6b7280",
  gray: "#6b7280",
  camo: "#4d7c0f",
  multi: "linear-gradient(135deg, #ef4444, #eab308, #22c55e, #3b82f6)",
};

function titleCase(value: string | null | undefined) {
  const cleaned = value?.trim();
  if (!cleaned) return "";
  return cleaned
    .split(/\s+/)
    .map((word) =>
      word
        .split("/")
        .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : part))
        .join("/"),
    )
    .join(" ");
}

function colorSwatch(value: string | null | undefined) {
  return COLOR_SWATCHES[value?.trim().toLowerCase() ?? ""] ?? "#9ca3af";
}

function stockBadge(quantity: number) {
  if (quantity <= 5)
    return {
      label: "CRITICAL",
      className: "border-destructive/30 bg-destructive/10 text-destructive",
    };
  if (quantity <= 10)
    return { label: "LOW STOCK", className: "border-amber-300 bg-amber-50 text-amber-700" };
  return null;
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function recalcInventoryTotal(inventoryId: string) {
  console.info("[inventory] recalculating parent quantity", { inventoryId });
  const { data, error } = await supabase
    .from("inventory_variants")
    .select("stock")
    .eq("inventory_id", inventoryId);
  if (error) {
    console.error("[inventory] variant total select failed", { error, inventoryId });
    throw error;
  }

  const rows = data ?? [];
  const quantity = rows.reduce((sum, row) => sum + Number(row.stock || 0), 0);
  const { error: updateError } = await supabase
    .from("inventory")
    .update({ total_stock: quantity })
    .eq("id", inventoryId);
  if (updateError) {
    console.error("[inventory] parent quantity update failed", {
      error: updateError,
      inventoryId,
      quantity,
    });
    throw updateError;
  }
}

function InventoryDetailPage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();

  const { data: item, isLoading } = useQuery({
    queryKey: ["inventory", id],
    queryFn: async () => {
      if (!isUuid(id)) return null;

      console.info("[inventory] loading inventory detail", { id });
      const { data: inventory, error } = await supabase
        .from("inventory")
        .select("id, category, product_name, total_stock, created_at")
        .eq("id", id)
        .maybeSingle();
      if (error) {
        console.error("[inventory] inventory detail select failed", { error, id });
        throw error;
      }
      if (!inventory) return null;

      const { data: variants, error: variantError } = await supabase
        .from("inventory_variants")
        .select("id, inventory_id, variant_name, stock, created_at")
        .eq("inventory_id", id)
        .order("variant_name");
      if (variantError) {
        console.error("[inventory] variant detail select failed", { variantError, id });
        throw variantError;
      }

      return {
        id: inventory.id,
        category: inventory.category || "Miscellaneous",
        product_type: inventory.product_name,
        quantity: Number(inventory.total_stock || 0),
        unit: "pcs",
        created_at: inventory.created_at || new Date().toISOString(),
        inventory_variants: (variants ?? []).map((variant) => {
          const parsed = parseVariantName(variant.variant_name);
          return {
            id: variant.id,
            inventory_id: variant.inventory_id,
            color: parsed.color,
            size: parsed.size,
            material: parsed.material,
            quantity: Number(variant.stock || 0),
          };
        }),
      };
    },
  });

  const adjustVariant = useMutation({
    mutationFn: async ({ variant, quantity }: { variant: Variant; quantity: number }) => {
      if (!Number.isFinite(quantity) || quantity < 0) throw new Error("Enter a valid quantity");
      const { error } = await supabase
        .from("inventory_variants")
        .update({ stock: quantity })
        .eq("id", variant.id);
      if (error) {
        console.error("[inventory] variant quantity update failed", { error, variant, quantity });
        throw error;
      }
      await recalcInventoryTotal(variant.inventory_id);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["inventory"] });
      qc.invalidateQueries({ queryKey: ["inventory", id] });
    },
    onError: (err) => toast.error(friendlyErrorMessage(err, "Could not update stock")),
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-8 text-sm text-muted-foreground">
          Loading inventory...
        </CardContent>
      </Card>
    );
  }

  if (!item) return <EmptyDetail />;

  const variants = item.inventory_variants ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-3">
          <Button asChild variant="ghost" size="sm" className="-ml-2">
            <Link to="/inventory">
              <ArrowLeft className="mr-2 h-4 w-4" /> Inventory
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-4xl">
                {titleCase(item.category)} {titleCase(item.product_type)}
              </h1>
              <QrCode className="h-5 w-5 text-muted-foreground" />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge variant="secondary" className="rounded-md">
                {titleCase(item.category)}
              </Badge>
              <Badge variant="outline" className="rounded-md">
                {titleCase(item.product_type)}
              </Badge>
              <Badge variant="outline" className="rounded-md">
                {variants.length} {variants.length === 1 ? "Variant" : "Variants"}
              </Badge>
            </div>
          </div>
        </div>

        <Card className="min-w-44 border-border/70 shadow-sm">
          <CardContent className="p-4">
            <div className="font-display text-4xl leading-none">{Number(item.quantity)}</div>
            <div className="mt-1 text-xs uppercase tracking-widest text-muted-foreground">
              {titleCase(item.unit)}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/70 shadow-sm">
        <CardContent className="p-0">
          <div className="border-b px-5 py-4">
            <h2 className="font-display text-2xl">Variants</h2>
          </div>
          {variants.length === 0 ? (
            <div className="px-5 py-10 text-sm text-muted-foreground">
              No variants are attached to this inventory item yet.
            </div>
          ) : (
            <div className="divide-y">
              {variants.map((variant) => (
                <VariantRow
                  key={variant.id}
                  item={item}
                  variant={variant}
                  onAdjust={(nextQuantity) =>
                    adjustVariant.mutate({ variant, quantity: nextQuantity })
                  }
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function VariantRow({
  item,
  variant,
  onAdjust,
}: {
  item: InventoryItem;
  variant: Variant;
  onAdjust: (quantity: number) => void;
}) {
  const quantity = Number(variant.quantity || 0);
  const lowStock = stockBadge(quantity);

  return (
    <div className="flex flex-col gap-4 px-5 py-4 md:flex-row md:items-center md:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <ColorDot color={variant.color} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
            <span className="truncate">{titleCase(variant.color) || "Unknown"}</span>
            <span className="text-muted-foreground">|</span>
            <span>{titleCase(variant.size) || "Default"}</span>
            <span className="text-muted-foreground">|</span>
            <span>{titleCase(variant.material) || "Default"}</span>
            <span className="text-muted-foreground">|</span>
            <span>
              {quantity} {titleCase(item.unit)}
            </span>
            {lowStock && (
              <Badge variant="outline" className={`rounded-md ${lowStock.className}`}>
                {lowStock.label}
              </Badge>
            )}
          </div>
        </div>
      </div>
      <QuantityEditor quantity={quantity} unit={item.unit} onChange={onAdjust} />
    </div>
  );
}

function ColorDot({ color }: { color: string | null | undefined }) {
  return (
    <span
      className="h-4 w-4 shrink-0 rounded-full border border-border"
      style={{ background: colorSwatch(color) }}
      aria-hidden="true"
    />
  );
}

function QuantityEditor({
  quantity,
  unit,
  onChange,
}: {
  quantity: number;
  unit: string;
  onChange: (quantity: number) => void;
}) {
  const [value, setValue] = useState(String(quantity));

  useEffect(() => {
    setValue(String(quantity));
  }, [quantity]);

  const commit = () => {
    const nextQuantity = Number(value);
    if (!Number.isFinite(nextQuantity) || nextQuantity < 0) {
      toast.error("Enter a valid quantity");
      setValue(String(quantity));
      return;
    }
    if (nextQuantity !== quantity) onChange(nextQuantity);
  };

  return (
    <div className="flex items-center gap-1">
      <Button
        size="icon"
        variant="outline"
        onClick={() => onChange(Math.max(0, quantity - 1))}
        className="h-8 w-8"
      >
        <Minus className="h-4 w-4" />
      </Button>
      <Input
        value={value}
        type="number"
        min="0"
        step="0.01"
        onChange={(event) => setValue(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
          }
        }}
        className="h-8 w-20 text-center"
      />
      <Button
        size="icon"
        variant="outline"
        onClick={() => onChange(quantity + 1)}
        className="h-8 w-8"
      >
        <Plus className="h-4 w-4" />
      </Button>
      <span className="ml-1 whitespace-nowrap text-xs text-muted-foreground">
        {titleCase(unit)}
      </span>
    </div>
  );
}

function EmptyDetail() {
  return (
    <Card className="border-dashed">
      <CardContent className="py-16 text-center">
        <Boxes className="h-10 w-10 mx-auto text-muted-foreground/60 mb-3" />
        <p className="font-display text-xl">Inventory item not found</p>
        <Button asChild variant="ghost" className="mt-3">
          <Link to="/inventory">Back to Inventory</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
