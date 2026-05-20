import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Boxes,
  ChevronDown,
  Download,
  FileSpreadsheet,
  Filter,
  ImageIcon,
  PackagePlus,
  Plus,
  Search,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentUserId } from "@/lib/auth";
import { COLORS, EXPENSE_CATEGORIES, PRODUCT_TYPES, SIZES_BY_CATEGORY } from "@/lib/format";
import { buildVariantName, friendlyErrorMessage, parseVariantName } from "@/lib/supabase-compat";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/inventory")({ component: InventoryPage });

type StockStatus = "in stock" | "low stock" | "out of stock";

type Variant = {
  id: string;
  inventory_id: string;
  size: string | null;
  color: string | null;
  material: string | null;
  quantity: number;
  unit: string | null;
  supplier_name: string | null;
  image_url: string | null;
  low_stock_threshold: number | null;
  sku: string | null;
};

type InventoryItem = {
  id: string;
  category: string;
  product_type: string;
  quantity: number;
  unit: string;
  created_at: string;
  image_url: string | null;
  supplier_name: string | null;
  status: string | null;
  sku: string | null;
  inventory_variants: Variant[];
};

const CATEGORY_TABS = ["All", "Rope", "Hardware", "Packaging", "Accessories"] as const;
const STATUS_FILTERS = ["All", "In stock", "Low stock", "Out of stock"] as const;
const SUGGESTED_UNITS = ["pcs", "meter", "feet", "roll", "kg", "g"];
const PAGE_SIZE = 20;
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
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

function productName(item: InventoryItem) {
  return [item.product_type, item.category !== item.product_type ? item.category : null]
    .filter(Boolean)
    .map((part) => titleCase(part))
    .join(" / ");
}

function variantName(variant: Variant) {
  return (
    [variant.color, variant.size, variant.material].filter(Boolean).map(titleCase).join(" / ") ||
    "Default variant"
  );
}

function variantStatus(variant: Variant): StockStatus {
  const stock = Number(variant.quantity || 0);
  const threshold = Number(variant.low_stock_threshold ?? 100);
  if (stock <= 0) return "out of stock";
  if (stock <= threshold) return "low stock";
  return "in stock";
}

function productStatus(item: InventoryItem): StockStatus | "active" {
  const variants = item.inventory_variants ?? [];
  if (variants.length === 0) return Number(item.quantity || 0) > 0 ? "active" : "out of stock";
  const statuses = variants.map(variantStatus);
  if (statuses.every((status) => status === "out of stock")) return "out of stock";
  if (statuses.some((status) => status === "low stock" || status === "out of stock"))
    return "low stock";
  return "active";
}

function statusClass(status: StockStatus | "active") {
  if (status === "out of stock") return "border-destructive/30 bg-destructive/10 text-destructive";
  if (status === "low stock") return "border-amber-300 bg-amber-50 text-amber-700";
  return "border-emerald-300 bg-emerald-50 text-emerald-700";
}

function categoryGroup(item: InventoryItem) {
  const haystack = `${item.category} ${item.product_type}`.toLowerCase();
  if (haystack.includes("rope")) return "Rope";
  if (haystack.includes("pack")) return "Packaging";
  if (/(ring|hook|buckle|clip|metal|tool|equipment)/.test(haystack)) return "Hardware";
  return "Accessories";
}

function colorSwatch(value: string | null | undefined) {
  return COLOR_SWATCHES[value?.trim().toLowerCase() ?? ""] ?? "#9ca3af";
}

async function recalcInventoryTotal(inventoryId: string) {
  const { data, error } = await supabase
    .from("inventory_variants")
    .select("stock")
    .eq("inventory_id", inventoryId);
  if (error) throw error;
  const quantity = (data ?? []).reduce((sum, row) => sum + Number(row.stock || 0), 0);
  const { error: updateError } = await supabase
    .from("inventory")
    .update({ total_stock: quantity })
    .eq("id", inventoryId);
  if (updateError) throw updateError;
}

function mapVariantRow(
  variant: {
    id: string;
    inventory_id: string;
    variant_name: string;
    stock: number | null;
    sku: string | null;
  },
  lowStockThreshold: number | null,
): Variant {
  const parsed = parseVariantName(variant.variant_name);
  return {
    id: variant.id,
    inventory_id: variant.inventory_id,
    color: parsed.color,
    size: parsed.size,
    material: parsed.material,
    quantity: Number(variant.stock || 0),
    unit: "pcs",
    supplier_name: null,
    image_url: null,
    low_stock_threshold: lowStockThreshold,
    sku: variant.sku,
  };
}

function InventoryPage() {
  const path = useRouterState({ select: (state) => state.location.pathname });
  if (path !== "/inventory") return <Outlet />;
  return <InventoryHome />;
}

function InventoryHome() {
  const qc = useQueryClient();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<(typeof CATEGORY_TABS)[number]>("All");
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>("All");
  const [supplierFilter, setSupplierFilter] = useState("All");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);

  const {
    data: items = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ["inventory"],
    queryFn: async () => {
      const { data: inventoryRows, error: inventoryError } = await supabase
        .from("inventory")
        .select(
          "id, category, product_name, total_stock, created_at, image_url, low_stock_threshold",
        )
        .order("created_at", { ascending: false });
      if (inventoryError) throw inventoryError;

      const ids = (inventoryRows ?? []).map((item) => item.id);
      if (ids.length === 0) return [] as InventoryItem[];

      const { data: variantRows, error: variantError } = await supabase
        .from("inventory_variants")
        .select("id, inventory_id, variant_name, stock, sku")
        .in("inventory_id", ids)
        .order("variant_name");
      if (variantError) throw variantError;

      const thresholdByInventory = new Map(
        (inventoryRows ?? []).map((item) => [item.id, Number(item.low_stock_threshold ?? 100)]),
      );
      const variantsByInventory = new Map<string, Variant[]>();
      (variantRows ?? []).forEach((variant) => {
        const current = variantsByInventory.get(variant.inventory_id) ?? [];
        current.push(mapVariantRow(variant, thresholdByInventory.get(variant.inventory_id) ?? 100));
        variantsByInventory.set(variant.inventory_id, current);
      });

      return (inventoryRows ?? []).map((item) => ({
        id: item.id,
        category: item.category || "Miscellaneous",
        product_type: item.product_name,
        quantity: Number(item.total_stock || 0),
        unit: "pcs",
        created_at: item.created_at || new Date().toISOString(),
        image_url: item.image_url,
        supplier_name: null,
        status: null,
        sku: null,
        inventory_variants: variantsByInventory.get(item.id) ?? [],
      }));
    },
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error: deleteError } = await supabase.from("inventory").delete().eq("id", id);
      if (deleteError) throw deleteError;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["inventory"] });
      toast.success("Inventory item removed");
    },
    onError: (err) => toast.error(friendlyErrorMessage(err, "Could not remove inventory item")),
  });

  const suppliers = useMemo(() => {
    const names = new Set<string>();
    items.forEach((item) => {
      if (item.supplier_name) names.add(item.supplier_name);
      item.inventory_variants?.forEach((variant) => {
        if (variant.supplier_name) names.add(variant.supplier_name);
      });
    });
    return ["All", ...Array.from(names).sort()];
  }, [items]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter((item) => {
      const status = productStatus(item);
      const variants = item.inventory_variants ?? [];
      const searchable = [
        item.product_type,
        item.category,
        item.supplier_name,
        item.sku,
        ...variants.flatMap((variant) => [
          variantName(variant),
          variant.sku,
          variant.supplier_name,
          variant.color,
          variant.size,
          variant.material,
        ]),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      if (needle && !searchable.includes(needle)) return false;
      if (category !== "All" && categoryGroup(item) !== category) return false;
      if (statusFilter !== "All" && status !== statusFilter.toLowerCase()) return false;
      if (supplierFilter !== "All") {
        const hasSupplier =
          item.supplier_name === supplierFilter ||
          variants.some((variant) => variant.supplier_name === supplierFilter);
        if (!hasSupplier) return false;
      }
      if (lowStockOnly && !variants.some((variant) => variantStatus(variant) === "low stock")) {
        return false;
      }
      return true;
    });
  }, [category, items, lowStockOnly, query, statusFilter, supplierFilter]);

  const summary = useMemo(() => {
    const variants = items.flatMap((item) => item.inventory_variants ?? []);
    return {
      totalProducts: items.length,
      totalStock: variants.reduce((sum, variant) => sum + Number(variant.quantity || 0), 0),
      lowStock: variants.filter((variant) => variantStatus(variant) === "low stock").length,
      growth: items.filter((item) => {
        const created = new Date(item.created_at);
        const now = new Date();
        return created.getMonth() === now.getMonth() && created.getFullYear() === now.getFullYear();
      }).length,
    };
  }, [items]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const exportRows = () => {
    const rows = filtered.flatMap((item) => {
      const variants = item.inventory_variants.length ? item.inventory_variants : [null];
      return variants.map((variant) => ({
        product: productName(item),
        variant: variant ? variantName(variant) : "",
        stock: variant ? Number(variant.quantity || 0) : Number(item.quantity || 0),
        unit: variant?.unit || item.unit,
        supplier: variant?.supplier_name || item.supplier_name || "",
        status: variant ? variantStatus(variant) : productStatus(item),
        sku: variant?.sku || item.sku || "",
      }));
    });
    const csv = [
      ["Product", "Variant", "Stock", "Unit", "Supplier", "Status", "SKU"],
      ...rows.map((row) =>
        Object.values(row).map((value) => `"${String(value).replaceAll('"', '""')}"`),
      ),
    ]
      .map((row) => row.join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `nausikhiye-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Inventory CSV exported");
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">Stockroom</p>
          <h1 className="mt-1 font-display text-4xl text-foreground sm:text-5xl">Inventory</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Purchased and manually created stock only, organized by product and variant.
          </p>
        </div>
      </div>

      <Card className="rounded-lg border-white/80 bg-card shadow-sm shadow-slate-200/70">
        <CardContent className="p-4">
          <div className="grid gap-3 lg:grid-cols-[1fr_auto_auto_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
                placeholder="Search products, variants, SKU..."
                className="h-11 rounded-lg bg-background pl-9"
              />
            </div>
            <Button
              variant="outline"
              className="h-11 rounded-lg"
              onClick={() => setLowStockOnly((value) => !value)}
            >
              <Filter className="mr-2 h-4 w-4" /> Filter
            </Button>
            <Button variant="outline" className="h-11 rounded-lg" onClick={exportRows}>
              <Download className="mr-2 h-4 w-4" /> Export
            </Button>
            <Button
              className="h-11 rounded-lg bg-accent text-accent-foreground shadow-lg shadow-accent/20 hover:opacity-95"
              onClick={() => setOpen(true)}
            >
              <Plus className="mr-2 h-4 w-4" /> Add Product
            </Button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as (typeof STATUS_FILTERS)[number])}
            >
              <SelectTrigger className="rounded-lg bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_FILTERS.map((value) => (
                  <SelectItem key={value} value={value}>
                    {value}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={supplierFilter} onValueChange={setSupplierFilter}>
              <SelectTrigger className="rounded-lg bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {suppliers.map((value) => (
                  <SelectItem key={value} value={value}>
                    {value}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant={lowStockOnly ? "default" : "outline"}
              className="rounded-lg"
              onClick={() => setLowStockOnly((value) => !value)}
            >
              <AlertTriangle className="mr-2 h-4 w-4" /> Low stock only
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Total Products"
          value={summary.totalProducts.toLocaleString("en-IN")}
          icon={Boxes}
        />
        <MetricCard
          title="Total Stock"
          value={summary.totalStock.toLocaleString("en-IN")}
          icon={PackagePlus}
        />
        <MetricCard
          title="Low Stock Items"
          value={summary.lowStock.toLocaleString("en-IN")}
          icon={AlertTriangle}
        />
        <MetricCard
          title="Inventory Growth"
          value={`+${summary.growth.toLocaleString("en-IN")} this month`}
          icon={TrendingUp}
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {CATEGORY_TABS.map((tab) => (
          <Button
            key={tab}
            type="button"
            variant={category === tab ? "default" : "outline"}
            onClick={() => {
              setCategory(tab);
              setPage(1);
            }}
            className={cn("rounded-full", category === tab && "bg-primary text-primary-foreground")}
          >
            {tab}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <InventorySkeleton />
      ) : error ? (
        <StateCard
          icon={AlertTriangle}
          title="Could not load inventory"
          description={error.message || "Please check Supabase permissions and migrations."}
        />
      ) : filtered.length === 0 ? (
        <StateCard
          icon={Boxes}
          title="No inventory matches this view"
          description="Inventory appears after a purchase with quantity is saved or a product is manually added."
        />
      ) : (
        <Card className="overflow-hidden rounded-lg border-white/80 bg-card shadow-sm shadow-slate-200/70">
          <CardContent className="p-0">
            <div className="hidden grid-cols-[44px_72px_1.3fr_.8fr_.7fr_.7fr_.7fr] border-b bg-muted/50 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground md:grid">
              <span />
              <span>Image</span>
              <span>Product</span>
              <span>Category</span>
              <span>Variants</span>
              <span>Total stock</span>
              <span>Status</span>
            </div>
            <div className="divide-y">
              <AnimatePresence initial={false}>
                {paged.map((item) => (
                  <InventoryRow
                    key={item.id}
                    item={item}
                    isOpen={expanded.has(item.id)}
                    onToggle={() =>
                      setExpanded((current) => {
                        const next = new Set(current);
                        if (next.has(item.id)) next.delete(item.id);
                        else next.add(item.id);
                        return next;
                      })
                    }
                    onDelete={() => {
                      if (confirm("Remove this inventory item and all variants?"))
                        del.mutate(item.id);
                    }}
                  />
                ))}
              </AnimatePresence>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}-
          {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
          >
            Next
          </Button>
        </div>
      </div>

      <ProductDialog open={open} setOpen={setOpen} />
    </div>
  );
}

function MetricCard({
  title,
  value,
  icon: Icon,
}: {
  title: string;
  value: string;
  icon: typeof Boxes;
}) {
  return (
    <Card className="rounded-lg border-white/80 bg-card shadow-sm shadow-slate-200/60">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="rounded-lg bg-secondary p-2 text-primary">
            <Icon className="h-4 w-4" />
          </div>
          <div className="h-2 w-2 rounded-full bg-success" />
        </div>
        <p className="mt-4 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {title}
        </p>
        <p className="mt-1 truncate text-2xl font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}

function InventoryRow({
  item,
  isOpen,
  onToggle,
  onDelete,
}: {
  item: InventoryItem;
  isOpen: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const navigate = useNavigate();
  const status = productStatus(item);
  const variants = item.inventory_variants ?? [];

  return (
    <motion.div layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="grid gap-3 px-4 py-4 transition-colors hover:bg-muted/35 md:grid-cols-[44px_72px_1.3fr_.8fr_.7fr_.7fr_.7fr] md:items-center">
        <Button size="icon" variant="ghost" onClick={onToggle} className="h-9 w-9 rounded-md">
          <ChevronDown className={cn("h-4 w-4 transition-transform", isOpen && "rotate-180")} />
        </Button>
        <ProductImage src={item.image_url || variants[0]?.image_url} label={productName(item)} />
        <button
          className="min-w-0 text-left"
          onClick={() => navigate({ to: "/inventory/$id", params: { id: item.id } })}
        >
          <p className="truncate font-semibold text-foreground">{productName(item)}</p>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {item.sku || item.supplier_name || "No SKU or supplier"}
          </p>
        </button>
        <Badge variant="secondary" className="w-fit rounded-md">
          {categoryGroup(item)}
        </Badge>
        <span className="text-sm font-medium">{variants.length} variants</span>
        <span className="text-sm font-semibold">
          {Number(item.quantity || 0).toLocaleString("en-IN")} {item.unit}
        </span>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className={cn("w-fit rounded-md", statusClass(status))}>
            {status}
          </Badge>
          <Button
            size="icon"
            variant="ghost"
            onClick={onDelete}
            className="h-8 w-8"
            title="Delete product"
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden bg-muted/25"
          >
            {variants.length === 0 ? (
              <div className="px-6 py-5 text-sm text-muted-foreground">
                No variants are attached yet.
              </div>
            ) : (
              <div className="divide-y border-t">
                {variants.map((variant) => (
                  <VariantRow key={variant.id} item={item} variant={variant} />
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function VariantRow({ item, variant }: { item: InventoryItem; variant: Variant }) {
  const status = variantStatus(variant);
  return (
    <div className="grid gap-3 px-6 py-3 text-sm md:grid-cols-[72px_1.2fr_.5fr_.5fr_.6fr_.5fr_.8fr_.7fr] md:items-center md:pl-[132px]">
      <ProductImage src={variant.image_url} label={variantName(variant)} small />
      <div className="min-w-0">
        <p className="truncate font-medium">{variantName(variant)}</p>
        <p className="truncate text-xs text-muted-foreground">{variant.sku || "No SKU"}</p>
      </div>
      <div className="flex items-center gap-2">
        <span
          className="h-3.5 w-3.5 rounded-full border"
          style={{ background: colorSwatch(variant.color) }}
        />
        <span>{titleCase(variant.color) || "Any"}</span>
      </div>
      <span>{titleCase(variant.size) || "Default"}</span>
      <span className="font-semibold">{Number(variant.quantity || 0).toLocaleString("en-IN")}</span>
      <span>{variant.unit || item.unit}</span>
      <span className="truncate">{variant.supplier_name || item.supplier_name || "Not set"}</span>
      <Badge variant="outline" className={cn("w-fit rounded-md", statusClass(status))}>
        {status}
      </Badge>
    </div>
  );
}

function ProductImage({
  src,
  label,
  small = false,
}: {
  src: string | null | undefined;
  label: string;
  small?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted text-muted-foreground",
        small ? "h-10 w-10" : "h-14 w-14",
      )}
    >
      {src ? (
        <img src={src} alt={label} loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <ImageIcon className="h-5 w-5" />
      )}
    </div>
  );
}

function ProductDialog({ open, setOpen }: { open: boolean; setOpen: (value: boolean) => void }) {
  const qc = useQueryClient();
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [productType, setProductType] = useState(PRODUCT_TYPES[0]);
  const [unit, setUnit] = useState("pcs");
  const [quantity, setQuantity] = useState("0");
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [material, setMaterial] = useState("");
  const [supplier, setSupplier] = useState("");
  const [sku, setSku] = useState("");
  const [saving, setSaving] = useState(false);
  const sizeOptions = SIZES_BY_CATEGORY[productType as keyof typeof SIZES_BY_CATEGORY] ?? [];

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const quantityValue = Number(quantity);
    if (!productType.trim() || !category.trim())
      return toast.error("Product and category are required");
    if (!Number.isFinite(quantityValue) || quantityValue < 0)
      return toast.error("Enter a valid quantity");
    setSaving(true);
    try {
      const userId = await getCurrentUserId();
      const { data: existingInventory, error: readError } = await supabase
        .from("inventory")
        .select("id")
        .eq("category", category)
        .eq("product_name", productType)
        .limit(1);
      if (readError) throw readError;

      const inventory =
        existingInventory?.[0] ??
        (
          await supabase
            .from("inventory")
            .insert({
              category,
              product_name: productType,
              total_stock: 0,
              description: supplier ? `Supplier: ${supplier}` : null,
              created_by: userId,
            })
            .select("id")
            .single()
        ).data;
      if (!inventory) throw new Error("Could not create inventory item");

      const variantQuery = supabase
        .from("inventory_variants")
        .select("id, stock")
        .eq("inventory_id", inventory.id)
        .eq("variant_name", buildVariantName({ color, size, material }));
      const { data: existingVariant, error: variantReadError } = await variantQuery.limit(1);
      if (variantReadError) throw variantReadError;

      const matchedVariant = existingVariant?.[0];
      const variantPayload = {
        inventory_id: inventory.id,
        variant_name: buildVariantName({ color, size, material }),
        sku: sku || null,
      };
      const { error: variantError } = matchedVariant
        ? await supabase
            .from("inventory_variants")
            .update({
              ...variantPayload,
              stock: Number(matchedVariant.stock || 0) + quantityValue,
            })
            .eq("id", matchedVariant.id)
        : await supabase.from("inventory_variants").insert({
            ...variantPayload,
            stock: quantityValue,
          });
      if (variantError) throw variantError;
      await recalcInventoryTotal(inventory.id);
      qc.invalidateQueries({ queryKey: ["inventory"] });
      toast.success("Product added");
      setOpen(false);
      setQuantity("0");
      setSize("");
      setColor("");
      setMaterial("");
      setSupplier("");
      setSku("");
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "Could not add product"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-lg">
        <DialogHeader>
          <DialogTitle className="text-2xl font-semibold">Add Product</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category">
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EXPENSE_CATEGORIES.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Product">
              <Select value={productType} onValueChange={setProductType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRODUCT_TYPES.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Quantity">
              <Input
                type="number"
                step="0.01"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
              />
            </Field>
            <Field label="Unit">
              <Input
                list="inventory-units"
                value={unit}
                onChange={(event) => setUnit(event.target.value)}
              />
              <datalist id="inventory-units">
                {SUGGESTED_UNITS.map((option) => (
                  <option key={option} value={option} />
                ))}
              </datalist>
            </Field>
            <Field label="Color">
              <Input
                list="inventory-color-options"
                value={color}
                onChange={(event) => setColor(event.target.value)}
              />
              <datalist id="inventory-color-options">
                {COLORS.map((option) => (
                  <option key={option} value={option} />
                ))}
              </datalist>
            </Field>
            <Field label="Size">
              <Input
                list="inventory-size-options"
                value={size}
                onChange={(event) => setSize(event.target.value)}
              />
              <datalist id="inventory-size-options">
                {sizeOptions.map((option) => (
                  <option key={option} value={option} />
                ))}
              </datalist>
            </Field>
            <Field label="Material">
              <Input value={material} onChange={(event) => setMaterial(event.target.value)} />
            </Field>
            <Field label="Supplier">
              <Input value={supplier} onChange={(event) => setSupplier(event.target.value)} />
            </Field>
            <Field label="SKU">
              <Input value={sku} onChange={(event) => setSku(event.target.value)} />
            </Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="bg-accent text-accent-foreground hover:opacity-95"
            >
              <FileSpreadsheet className="mr-2 h-4 w-4" /> {saving ? "Saving..." : "Add Product"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function InventorySkeleton() {
  return (
    <Card className="rounded-lg">
      <CardContent className="space-y-3 p-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-20 rounded-lg" />
        ))}
      </CardContent>
    </Card>
  );
}

function StateCard({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Boxes;
  title: string;
  description: string;
}) {
  return (
    <Card className="rounded-lg border-dashed bg-card/90 shadow-sm">
      <CardContent className="py-16 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-secondary text-primary">
          <Icon className="h-6 w-6" />
        </div>
        <p className="text-xl font-semibold">{title}</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}
