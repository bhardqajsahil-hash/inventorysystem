import { createFileRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Boxes,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  CircleCheck,
  Download,
  FileImage,
  Image as ImageIcon,
  Loader2,
  Package,
  Pencil,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  Upload,
  WalletCards,
  X,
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
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentUserId } from "@/lib/auth";
import { cn } from "@/lib/utils";
import {
  buildExpenseNotes,
  fileNameFromPublicUrl,
  friendlyErrorMessage,
  splitExpenseNotes,
  storagePathFromPublicUrl,
  type ExpenseMeta,
  type ExpenseVariantMeta,
} from "@/lib/supabase-compat";
import {
  COLORS,
  EXPENSE_CATEGORIES,
  INR,
  PAID_BY,
  PAYMENT_METHODS,
  PRODUCT_TYPES_BY_CATEGORY,
  PURCHASE_PURPOSES,
  ROPE_MATERIALS,
  ROPE_THICKNESS,
  SOURCES,
  fmtDate,
} from "@/lib/format";
import { syncInventoryVariants, type StockFields } from "@/lib/inventory-sync";

export const Route = createFileRoute("/_app/expenses")({ component: ExpensesPage });

const BUCKET = "expense-files";
const today = () => new Date().toISOString().slice(0, 10);

type ExpenseImage = {
  id: string;
  expense_id: string;
  image_url: string;
  file_name?: string | null;
  file_type?: string | null;
  created_at: string;
};

type ProductImage = {
  id: string;
  expense_id: string;
  image_url: string;
  file_name: string | null;
  file_size: number | null;
  mime_type: string | null;
  created_at: string;
};

type Expense = {
  id: string;
  expense_title: string;
  category: string;
  expense_category?: string | null;
  product_type: string;
  amount: number;
  payment_method: string;
  paid_by: string;
  purchase_purpose: string | null;
  vendor_source: string | null;
  notes: string | null;
  quantity: number | null;
  unit: string | null;
  color: string | null;
  size: string | null;
  material: string | null;
  purchased_date: string;
  payment_proof_url?: string | null;
  created_by: string | null;
  created_at: string;
  variant_meta?: ExpenseVariantMeta[];
  expense_images?: ExpenseImage[];
  product_images?: ProductImage[];
};

type UploadPreview = {
  url: string;
  kind: "image" | "file";
  label: string;
};

type ProductImageDraft = {
  id: string;
  file: File;
  previewUrl: string;
};

type InventoryVariantDraft = {
  id: string;
  color: string;
  size: string;
  quantity: string;
  unit: string;
};

type GalleryImage = {
  id: string;
  url: string;
  fileName: string;
  type: "Product Image" | "Payment Proof";
};

function firstImage(expense: Expense | null) {
  return expense?.expense_images?.find((image) => !isProductImageUrl(image.image_url)) ?? null;
}

function isPdfUrl(url: string | null) {
  return Boolean(url?.toLowerCase().split("?")[0].endsWith(".pdf"));
}

function isProductImageUrl(url: string | null | undefined) {
  return Boolean(url?.includes("/product/"));
}

function normalizeExpense(row: {
  id: string;
  title: string;
  amount: number;
  category: string | null;
  notes: string | null;
  expense_date: string | null;
  created_by: string | null;
  created_at: string | null;
  expense_images?: {
    id: string;
    expense_id: string;
    image_url: string;
    created_at: string | null;
  }[];
}): Expense {
  const { meta, notes } = splitExpenseNotes(row.notes);
  const images = (row.expense_images ?? []).map((image) => ({
    id: image.id,
    expense_id: image.expense_id,
    image_url: image.image_url,
    file_name: fileNameFromPublicUrl(image.image_url),
    file_type: isPdfUrl(image.image_url) ? "application/pdf" : null,
    created_at: image.created_at || row.created_at || new Date().toISOString(),
  }));

  return {
    id: row.id,
    expense_title: row.title,
    category: row.category || "Miscellaneous",
    expense_category: row.category,
    product_type: meta.product_type || "Other",
    amount: Number(row.amount || 0),
    payment_method: meta.payment_method || PAYMENT_METHODS[0],
    paid_by: meta.paid_by || PAID_BY[0],
    purchase_purpose: meta.purchase_purpose || PURCHASE_PURPOSES[0],
    vendor_source: meta.vendor_source ?? null,
    notes: notes || null,
    quantity: meta.quantity ?? null,
    unit: meta.unit || "pcs",
    color: meta.color ?? null,
    size: meta.size ?? null,
    material: meta.material ?? null,
    purchased_date: row.expense_date || row.created_at?.slice(0, 10) || today(),
    created_by: row.created_by,
    created_at: row.created_at || new Date().toISOString(),
    variant_meta: meta.variants ?? [],
    expense_images: images,
    product_images: images
      .filter((image) => isProductImageUrl(image.image_url))
      .map((image) => ({
        id: image.id,
        expense_id: image.expense_id,
        image_url: image.image_url,
        file_name: image.file_name ?? "Product image",
        file_size: null,
        mime_type: image.file_type,
        created_at: image.created_at,
      })),
  };
}

function expenseStock(expense: Expense): StockFields {
  return {
    category: expense.category || expense.expense_category || "Miscellaneous",
    product_type: expense.product_type,
    quantity: expense.quantity,
    size: expense.size,
    color: expense.color,
    material: expense.material,
    unit: expense.unit || "pcs",
  };
}

function expenseVariantStocks(expense: Expense): StockFields[] {
  if (expense.variant_meta?.length) {
    return expense.variant_meta.map((variant) => ({
      category: expense.category || expense.expense_category || "Miscellaneous",
      product_type: expense.product_type,
      quantity: variant.quantity,
      size: variant.size,
      color: variant.color,
      material: expense.material,
      unit: variant.unit || expense.unit || "pcs",
    }));
  }
  return [expenseStock(expense)];
}

function expenseQuantity(expense: Expense) {
  return Number(expense.quantity || 0);
}

function expenseCategory(expense: Expense) {
  return expense.category || expense.expense_category || "Miscellaneous";
}

function galleryImages(expense: Expense): GalleryImage[] {
  const images = expense.expense_images ?? [];
  const productImages = images
    .filter((image) => isProductImageUrl(image.image_url))
    .map((image) => ({
      id: image.id,
      url: image.image_url,
      fileName: image.file_name || fileNameFromPublicUrl(image.image_url) || "Product image",
      type: "Product Image" as const,
    }));
  const proofImages = images
    .filter((image) => !isProductImageUrl(image.image_url))
    .map((image) => ({
      id: image.id,
      url: image.image_url,
      fileName: image.file_name || fileNameFromPublicUrl(image.image_url) || "Payment proof",
      type: "Payment Proof" as const,
    }));
  return [...productImages, ...proofImages];
}

function stockPreview(stock: StockFields) {
  const quantity = Number(stock.quantity || 0);
  if (quantity <= 0) return "No stock change";
  return `+${quantity} ${stock.unit || "pcs"} to ${stock.category} / ${stock.product_type}`;
}

function isMissingSchemaError(error: { code?: string; message?: string } | null) {
  return error?.code === "PGRST204" || error?.code === "PGRST205";
}

function expensePurchaseToken(expenseId: string) {
  return `expense:${expenseId}`;
}

async function deleteExpensePurchases(expenseId: string) {
  const { error } = await supabase
    .from("purchases")
    .delete()
    .ilike("notes", `%${expensePurchaseToken(expenseId)}%`);
  if (error) throw error;
}

async function replaceExpensePurchases({
  expenseId,
  title,
  amount,
  purchaseDate,
  notes,
  stocks,
  refs,
  createdBy,
}: {
  expenseId: string;
  title: string;
  amount: number;
  purchaseDate: string;
  notes: string | null;
  stocks: StockFields[];
  refs: Array<{ inventory_id: string; inventory_variant_id: string | null } | null>;
  createdBy: string;
}) {
  await deleteExpensePurchases(expenseId);
  const purchasableStocks = stocks
    .map((stock, index) => ({ stock, index }))
    .filter(({ stock }) => Number(stock.quantity || 0) > 0);
  if (purchasableStocks.length === 0) return;

  const totalQuantity = purchasableStocks.reduce(
    (sum, { stock }) => sum + Number(stock.quantity || 0),
    0,
  );
  const token = expensePurchaseToken(expenseId);
  const rows = purchasableStocks.map(({ stock, index }) => {
    const quantity = Number(stock.quantity || 0);
    const buyingPrice = totalQuantity > 0 ? amount / totalQuantity : amount;
    const ref = refs[index];
    return {
      inventory_id: ref?.inventory_id ?? null,
      variant_id: null,
      quantity,
      buying_price: buyingPrice,
      total_amount: buyingPrice * quantity,
      purchase_date: purchaseDate,
      notes: [token, title, notes].filter(Boolean).join("\n"),
      created_by: createdBy,
    };
  });

  const { error } = await supabase.from("purchases").insert(rows);
  if (error) throw error;
}

async function deleteExpenseImage(image: ExpenseImage) {
  const storagePath = storagePathFromPublicUrl(image.image_url, BUCKET);
  if (storagePath) {
    const { error: storageError } = await supabase.storage.from(BUCKET).remove([storagePath]);
    if (storageError) throw storageError;
  }

  const { error } = await supabase.from("expense_images").delete().eq("id", image.id);
  if (error) throw error;
}

function ExpensesPage() {
  const qc = useQueryClient();
  const { data: expenses = [], isLoading } = useQuery({
    queryKey: ["expenses"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("expenses")
        .select("*, expense_images(*)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((row) => normalizeExpense(row));
    },
  });

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const summary = useMemo(() => {
    const now = new Date();
    return expenses.reduce(
      (acc, expense) => {
        const amount = Number(expense.amount || 0);
        const purchased = new Date(expense.purchased_date);
        acc.total += amount;
        const category = expenseCategory(expense);
        if (category === "Raw Material") acc.raw += amount;
        if (category === "Packaging") acc.packaging += amount;
        acc.inventory += expenseQuantity(expense);
        if (
          purchased.getMonth() === now.getMonth() &&
          purchased.getFullYear() === now.getFullYear()
        ) {
          acc.month += 1;
        }
        return acc;
      },
      { total: 0, raw: 0, packaging: 0, inventory: 0, month: 0 },
    );
  }, [expenses]);

  const del = useMutation({
    mutationFn: async (expense: Expense) => {
      await syncInventoryVariants(expenseVariantStocks(expense), null);
      await deleteExpensePurchases(expense.id);
      const { error } = await supabase.from("expenses").delete().eq("id", expense.id);
      if (error) {
        await syncInventoryVariants(null, expenseVariantStocks(expense));
        throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["inventory"] });
      toast.success("Expense deleted and inventory synced");
    },
    onError: (err) => toast.error(friendlyErrorMessage(err, "Could not delete expense")),
  });

  const toggleExpanded = (id: string) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            Expense command center
          </div>
          <h1 className="mt-3 font-display text-4xl text-foreground sm:text-5xl">Expenses</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Track purchases, proof uploads, and inventory movement without changing the backend
            contract.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
          className="h-11 rounded-lg bg-accent px-4 text-accent-foreground shadow-lg shadow-accent/20 transition-all hover:-translate-y-0.5 hover:opacity-95"
        >
          <Plus className="mr-2 h-4 w-4" /> Add expense
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <SummaryCard title="Total Expenses" value={INR(summary.total)} icon={Receipt} delay={0} />
        <SummaryCard
          title="Raw Material Spend"
          value={INR(summary.raw)}
          icon={Boxes}
          delay={0.04}
        />
        <SummaryCard
          title="Packaging Spend"
          value={INR(summary.packaging)}
          icon={Package}
          delay={0.08}
        />
        <SummaryCard
          title="Inventory Added"
          value={`${summary.inventory.toLocaleString("en-IN")} units`}
          icon={CircleCheck}
          delay={0.12}
        />
        <SummaryCard
          title="Monthly Purchases"
          value={summary.month.toLocaleString("en-IN")}
          icon={CalendarDays}
          delay={0.16}
        />
      </div>

      {isLoading ? (
        <div className="grid gap-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-36 animate-pulse rounded-lg border bg-card shadow-sm" />
          ))}
        </div>
      ) : expenses.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="grid gap-3">
          <AnimatePresence initial={false}>
            {expenses.map((expense, index) => (
              <ExpenseRow
                key={expense.id}
                expense={expense}
                index={index}
                isOpen={expanded.has(expense.id)}
                onToggle={() => toggleExpanded(expense.id)}
                onEdit={() => {
                  setEditing(expense);
                  setOpen(true);
                }}
                onDelete={() => {
                  if (confirm("Delete this expense and sync inventory?")) del.mutate(expense);
                }}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      <ExpenseDialog key={editing?.id ?? "new"} open={open} setOpen={setOpen} editing={editing} />
    </div>
  );
}

function SummaryCard({
  title,
  value,
  icon: Icon,
  delay,
}: {
  title: string;
  value: string;
  icon: typeof Receipt;
  delay: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay }}
    >
      <Card className="overflow-hidden rounded-lg border-white/80 bg-card/95 shadow-sm shadow-slate-200/60 transition-all hover:-translate-y-0.5 hover:shadow-md">
        <CardContent className="p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="rounded-lg bg-secondary p-2 text-primary">
              <Icon className="h-4 w-4" />
            </div>
            <div className="h-2 w-2 rounded-full bg-success" />
          </div>
          <p className="mt-4 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {title}
          </p>
          <p className="mt-1 truncate text-xl font-semibold text-foreground">{value}</p>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function ExpenseRow({
  expense,
  index,
  isOpen,
  onToggle,
  onEdit,
  onDelete,
}: {
  expense: Expense;
  index: number;
  isOpen: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [galleryOpen, setGalleryOpen] = useState(false);
  const image = expense.product_images?.[0] ?? firstImage(expense);
  const imageUrl = image?.image_url ?? expense.payment_proof_url;
  const images = galleryImages(expense);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.25, delay: Math.min(index * 0.025, 0.16) }}
    >
      <Card className="overflow-hidden rounded-lg border-white/80 bg-card shadow-sm shadow-slate-200/70 transition-all hover:-translate-y-0.5 hover:shadow-md">
        <CardContent className="p-0">
          <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start">
            <a
              href={imageUrl ?? undefined}
              target="_blank"
              rel="noreferrer"
              className={cn(
                "flex h-28 w-full shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted text-muted-foreground sm:w-28",
                imageUrl && "transition-opacity hover:opacity-90",
              )}
            >
              {imageUrl ? (
                isPdfUrl(imageUrl) ? (
                  <Receipt className="h-7 w-7" />
                ) : (
                  <img
                    src={imageUrl}
                    alt={image?.file_name || "expense proof"}
                    className="h-full w-full object-cover"
                  />
                )
              ) : (
                <FileImage className="h-7 w-7" />
              )}
            </a>

            <div className="min-w-0 flex-1">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary" className="rounded-md">
                      {expenseCategory(expense)}
                    </Badge>
                    <Badge variant="outline" className="rounded-md">
                      {expense.product_type}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {fmtDate(expense.purchased_date)}
                    </span>
                  </div>
                  <h2 className="mt-2 truncate text-lg font-semibold text-foreground">
                    {expense.expense_title || "Untitled expense"}
                  </h2>
                  <div className="mt-1 text-2xl font-semibold tracking-normal">
                    {INR(Number(expense.amount))}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <IconButton label="Expand details" onClick={onToggle}>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </IconButton>
                  <IconButton label="Download images" onClick={() => setGalleryOpen(true)}>
                    <Download className="h-4 w-4" />
                  </IconButton>
                  <IconButton label="Edit expense" onClick={onEdit}>
                    <Pencil className="h-4 w-4" />
                  </IconButton>
                  <IconButton label="Delete expense" onClick={onDelete}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </IconButton>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {expense.material && <MetaPill label="Material" value={expense.material} />}
                {expense.vendor_source && <MetaPill label="Vendor" value={expense.vendor_source} />}
                {expenseQuantity(expense) ? (
                  <MetaPill
                    label="Quantity"
                    value={`${expenseQuantity(expense)} ${expense.unit || "pcs"}`}
                  />
                ) : null}
                <MetaPill label="Payment" value={expense.payment_method} />
              </div>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.22 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-4 grid gap-3 border-t pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                      <Detail label="Purpose" value={expense.purchase_purpose} />
                      <Detail label="Paid by" value={expense.paid_by} />
                      <Detail label="Proof files" value={expense.expense_images?.length || null} />
                      <Detail
                        label="Product images"
                        value={expense.product_images?.length || null}
                      />
                      <Detail
                        label="Inventory variant"
                        value={
                          [expense.color, expense.size].filter(Boolean).join(" / ") ||
                          (expense.quantity ? "Default" : null)
                        }
                      />
                      <div className="sm:col-span-2 lg:col-span-4">
                        <Detail label="Notes" value={expense.notes} />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </CardContent>
      </Card>
      <ImageGalleryDialog open={galleryOpen} setOpen={setGalleryOpen} images={images} />
    </motion.div>
  );
}

function EmptyState() {
  return (
    <Card className="rounded-lg border-dashed bg-card/90 shadow-sm">
      <CardContent className="py-16 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-secondary text-primary">
          <Receipt className="h-6 w-6" />
        </div>
        <p className="text-xl font-semibold">No expenses added yet</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          Add material, packaging, or operating purchases to start building the expense ledger.
        </p>
      </CardContent>
    </Card>
  );
}

function Detail({ label, value }: { label: string; value: string | number | null | undefined }) {
  if (!value) return null;
  return (
    <div>
      <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-1 font-medium text-foreground">{value}</div>
    </div>
  );
}

function MetaPill({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border bg-background px-2.5 py-1 text-xs text-muted-foreground">
      <span className="font-medium text-foreground">{label}</span>
      {value}
    </span>
  );
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="h-9 w-9 rounded-lg transition-all hover:bg-secondary"
    >
      {children}
    </Button>
  );
}

function ImageGalleryDialog({
  open,
  setOpen,
  images,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
  images: GalleryImage[];
}) {
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[86vh] max-w-3xl overflow-y-auto rounded-lg">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">Download Images</DialogTitle>
        </DialogHeader>
        {images.length === 0 ? (
          <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
            No product images or payment proof images uploaded.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {images.map((image) => (
              <div key={`${image.type}-${image.id}`} className="rounded-lg border bg-card p-3">
                <div className="flex h-40 items-center justify-center overflow-hidden rounded-md border bg-muted">
                  {isPdfUrl(image.url) ? (
                    <Receipt className="h-8 w-8 text-muted-foreground" />
                  ) : (
                    <img
                      src={image.url}
                      alt={image.fileName}
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
                <div className="mt-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Badge variant={image.type === "Product Image" ? "secondary" : "outline"}>
                      {image.type}
                    </Badge>
                    <p className="mt-2 truncate text-sm font-medium">{image.fileName}</p>
                  </div>
                  <Button asChild size="icon" variant="outline" className="shrink-0 rounded-lg">
                    <a href={image.url} target="_blank" rel="noreferrer" download={image.fileName}>
                      <Download className="h-4 w-4" />
                    </a>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

const newVariant = (unit = "pcs"): InventoryVariantDraft => ({
  id: crypto.randomUUID(),
  color: "",
  size: "",
  quantity: "",
  unit,
});

function variantsFromExpense(
  expense: Expense | null,
  fallbackUnit: string,
): InventoryVariantDraft[] {
  return [
    {
      id: crypto.randomUUID(),
      color: expense?.color ?? "",
      size: expense?.size ?? "",
      quantity: expense?.quantity?.toString() ?? "",
      unit: expense?.unit ?? fallbackUnit,
    },
  ];
}

function draftToStock(
  variant: InventoryVariantDraft,
  category: string,
  productType: string,
  material: string,
): StockFields {
  return {
    category,
    product_type: productType,
    quantity: variant.quantity ? Number(variant.quantity) : null,
    size: variant.size || null,
    color: variant.color || null,
    material: material || null,
    unit: variant.unit || "pcs",
  };
}

function ExpenseDialog({
  open,
  setOpen,
  editing,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
  editing: Expense | null;
}) {
  const qc = useQueryClient();
  const [title, setTitle] = useState(editing?.expense_title ?? "");
  const [category, setCategory] = useState(
    editing ? expenseCategory(editing) : EXPENSE_CATEGORIES[0],
  );
  const productTypes = useMemo(() => PRODUCT_TYPES_BY_CATEGORY[category] ?? ["Other"], [category]);
  const [productType, setProductType] = useState(editing?.product_type ?? productTypes[0]);
  const [amount, setAmount] = useState(editing?.amount?.toString() ?? "");
  const [unit, setUnit] = useState(
    editing?.unit ?? (editing?.product_type === "Rope" ? "meter" : "pcs"),
  );
  const [variants, setVariants] = useState<InventoryVariantDraft[]>(() =>
    variantsFromExpense(
      editing,
      editing?.unit ?? (editing?.product_type === "Rope" ? "meter" : "pcs"),
    ),
  );
  const [material, setMaterial] = useState(editing?.material ?? "");
  const [purchasePurpose, setPurchasePurpose] = useState(
    editing?.purchase_purpose ?? PURCHASE_PURPOSES[0],
  );
  const [paymentMethod, setPaymentMethod] = useState(editing?.payment_method ?? PAYMENT_METHODS[0]);
  const [paidBy, setPaidBy] = useState(
    editing?.paid_by && PAID_BY.includes(editing.paid_by) ? editing.paid_by : PAID_BY[0],
  );
  const [vendorSource, setVendorSource] = useState(editing?.vendor_source ?? "");
  const [purchasedDate, setPurchasedDate] = useState(editing?.purchased_date ?? today());
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<UploadPreview | null>(() => {
    const existing = firstImage(editing)?.image_url ?? editing?.payment_proof_url;
    if (!existing) return null;
    return { url: existing, kind: isPdfUrl(existing) ? "file" : "image", label: "Current proof" };
  });
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [productImageDrafts, setProductImageDrafts] = useState<ProductImageDraft[]>([]);
  const [removedProductImageIds, setRemovedProductImageIds] = useState<Set<string>>(new Set());
  const [productDragActive, setProductDragActive] = useState(false);
  const [saving, setSaving] = useState(false);

  const isRope = productType === "Rope";
  const sizeOptions = isRope ? ROPE_THICKNESS : [];
  const materialOptions = isRope ? ROPE_MATERIALS : [];
  const nextStocks = variants.map((variant) =>
    draftToStock(variant, category, productType, material),
  );
  const totalQuantity = variants.reduce((sum, variant) => sum + Number(variant.quantity || 0), 0);

  const onFile = (nextFile: File | null) => {
    setFile(nextFile);
    setRemoveExistingImage(!nextFile);
    if (!nextFile) {
      setPreview(null);
      return;
    }
    if (nextFile.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () =>
        setPreview({ url: reader.result as string, kind: "image", label: nextFile.name });
      reader.readAsDataURL(nextFile);
    } else {
      setPreview({ url: "", kind: "file", label: nextFile.name });
    }
  };

  const addProductFiles = (files: FileList | File[]) => {
    const accepted = Array.from(files).filter((nextFile) =>
      ["image/jpeg", "image/png", "image/webp"].includes(nextFile.type),
    );
    if (accepted.length !== Array.from(files).length) {
      toast.error("Product images must be JPG, PNG, or WEBP");
    }
    const drafts = accepted.map((nextFile) => ({
      id: crypto.randomUUID(),
      file: nextFile,
      previewUrl: URL.createObjectURL(nextFile),
    }));
    setProductImageDrafts((current) => [...current, ...drafts]);
  };

  const updateVariant = (
    id: string,
    field: keyof Omit<InventoryVariantDraft, "id">,
    value: string,
  ) => {
    setVariants((current) =>
      current.map((variant) => (variant.id === id ? { ...variant, [field]: value } : variant)),
    );
    if (field === "unit") setUnit(value || "pcs");
  };

  const addVariant = () => setVariants((current) => [...current, newVariant(unit)]);

  const removeVariant = (id: string) => {
    setVariants((current) =>
      current.length === 1 ? current : current.filter((variant) => variant.id !== id),
    );
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const amountValue = Number(amount);
    const cleanVariants = variants.map((variant) => ({
      ...variant,
      quantityValue: variant.quantity ? Number(variant.quantity) : 0,
    }));

    if (!title.trim()) return toast.error("Enter an expense title");
    if (!Number.isFinite(amountValue) || amountValue <= 0)
      return toast.error("Enter a valid amount");
    if (
      cleanVariants.some(
        (variant) => !Number.isFinite(variant.quantityValue) || variant.quantityValue < 0,
      )
    ) {
      return toast.error("Enter valid quantities for all variants");
    }

    setSaving(true);
    try {
      const userId = await getCurrentUserId();
      const syncedStocks = cleanVariants.map((variant) =>
        draftToStock(
          { ...variant, quantity: variant.quantityValue ? variant.quantityValue.toString() : "" },
          category,
          productType,
          material,
        ),
      );
      const previousStocks = editing ? expenseVariantStocks(editing) : null;
      const syncedRefs = await syncInventoryVariants(previousStocks, syncedStocks);
      const firstVariant = cleanVariants[0];
      const summaryQuantity = cleanVariants.reduce(
        (sum, variant) => sum + variant.quantityValue,
        0,
      );
      const meta: ExpenseMeta = {
        product_type: productType,
        payment_method: paymentMethod,
        paid_by: paidBy,
        purchase_purpose: purchasePurpose,
        vendor_source: vendorSource || null,
        quantity: summaryQuantity || null,
        unit,
        color: firstVariant?.color || null,
        size: firstVariant?.size || null,
        material: material || null,
        variants: cleanVariants.map((variant) => ({
          color: variant.color || null,
          size: variant.size || null,
          quantity: variant.quantityValue || null,
          unit: variant.unit || unit || "pcs",
        })),
      };

      const payload = {
        title: title.trim(),
        category,
        amount: amountValue,
        expense_date: purchasedDate,
        notes: buildExpenseNotes(notes, meta),
        created_by: userId,
      };

      let expenseId = editing?.id ?? null;
      if (editing) {
        const { error } = await supabase.from("expenses").update(payload).eq("id", editing.id);
        if (error) {
          await syncInventoryVariants(syncedStocks, previousStocks);
          throw error;
        }
      } else {
        const { data, error } = await supabase
          .from("expenses")
          .insert(payload)
          .select("id")
          .single();
        if (error) {
          await syncInventoryVariants(syncedStocks, null);
          throw error;
        }
        expenseId = data.id;
      }

      if (expenseId && removeExistingImage && !file) {
        const existingImage = firstImage(editing);
        if (existingImage) await deleteExpenseImage(existingImage);
      }

      if (expenseId && file) {
        const path = `${expenseId}/proof/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
        const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file, {
          cacheControl: "3600",
          upsert: false,
        });
        if (uploadError) throw uploadError;

        const imageUrl = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
        const existingImage = firstImage(editing);
        if (existingImage) {
          const { error } = await supabase
            .from("expense_images")
            .update({ image_url: imageUrl })
            .eq("id", existingImage.id);
          if (error) throw error;
        } else {
          const { error } = await supabase.from("expense_images").insert({
            expense_id: expenseId,
            image_url: imageUrl,
          });
          if (error) throw error;
        }
      }

      if (expenseId && removedProductImageIds.size > 0) {
        const removable = (editing?.expense_images ?? []).filter((image) =>
          removedProductImageIds.has(image.id),
        );
        for (const image of removable) await deleteExpenseImage(image);
      }

      if (expenseId && productImageDrafts.length > 0) {
        for (const draft of productImageDrafts) {
          const path = `${expenseId}/product/${Date.now()}-${draft.file.name.replace(/[^\w.-]/g, "_")}`;
          const { error: uploadError } = await supabase.storage
            .from(BUCKET)
            .upload(path, draft.file, {
              cacheControl: "3600",
              upsert: false,
            });
          if (uploadError) throw uploadError;
          const imageUrl = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
          const { error } = await supabase.from("expense_images").insert({
            expense_id: expenseId,
            image_url: imageUrl,
          });
          if (error) throw error;
        }
      }

      if (expenseId) {
        await replaceExpensePurchases({
          expenseId,
          title: title.trim(),
          amount: amountValue,
          purchaseDate: purchasedDate,
          notes: notes || null,
          stocks: syncedStocks,
          refs: syncedRefs,
          createdBy: userId,
        });
      }

      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["inventory"] });
      toast.success(editing ? "Expense updated" : "Expense added");
      setOpen(false);
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "Save failed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[92vh] max-w-4xl overflow-hidden rounded-lg p-0">
        <DialogHeader className="border-b bg-card px-6 py-5">
          <DialogTitle className="text-2xl font-semibold">
            {editing ? "Edit expense" : "New expense"}
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            Inventory and proof uploads stay synced with the existing Supabase tables.
          </p>
        </DialogHeader>

        <form onSubmit={submit} className="flex max-h-[calc(92vh-96px)] flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto bg-background/70 p-4 sm:p-6">
            <FormSection title="Basic Expense Info">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Expense Title">
                  <Input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    required
                  />
                </Field>
                <Field label="Purchased Date">
                  <Input
                    type="date"
                    value={purchasedDate}
                    onChange={(event) => setPurchasedDate(event.target.value)}
                    required
                  />
                </Field>
                <Field label="Category">
                  <OptionSelect
                    value={category}
                    onChange={(value) => {
                      setCategory(value);
                      const nextType = PRODUCT_TYPES_BY_CATEGORY[value]?.[0] ?? "Other";
                      setProductType(nextType);
                      const nextUnit = nextType === "Rope" ? "meter" : "pcs";
                      setUnit(nextUnit);
                      setVariants((current) =>
                        current.map((variant) => ({ ...variant, unit: nextUnit })),
                      );
                    }}
                    options={EXPENSE_CATEGORIES}
                  />
                </Field>
                <Field label="Product Type">
                  <OptionSelect
                    value={productType}
                    onChange={(value) => {
                      setProductType(value);
                      const nextUnit = value === "Rope" ? "meter" : "pcs";
                      setUnit(nextUnit);
                      setVariants((current) =>
                        current.map((variant) => ({ ...variant, unit: nextUnit })),
                      );
                    }}
                    options={productTypes}
                  />
                </Field>
                <Field label="Amount (INR)">
                  <Input
                    type="number"
                    step="0.01"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    required
                  />
                </Field>
              </div>
            </FormSection>

            <FormSection title="Product Details">
              <AnimatePresence mode="popLayout">
                {isRope && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="mb-4 rounded-lg border bg-secondary/60 p-3 text-sm text-muted-foreground"
                  >
                    Rope selected: inventory variants below drive thickness, color, quantity, and
                    unit matching.
                  </motion.div>
                )}
              </AnimatePresence>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Material">
                  <Input
                    list="material-options"
                    value={material}
                    onChange={(event) => setMaterial(event.target.value)}
                  />
                  <datalist id="material-options">
                    {materialOptions.map((option) => (
                      <option key={option} value={option} />
                    ))}
                  </datalist>
                </Field>
                <Field label="Vendor / Source">
                  <Input
                    list="source-options"
                    value={vendorSource}
                    onChange={(event) => setVendorSource(event.target.value)}
                  />
                  <datalist id="source-options">
                    {SOURCES.map((option) => (
                      <option key={option} value={option} />
                    ))}
                  </datalist>
                </Field>
              </div>
            </FormSection>

            <FormSection title="Inventory Details">
              <div className="space-y-3">
                {variants.map((variant, index) => (
                  <div
                    key={variant.id}
                    className="grid gap-3 rounded-lg border bg-background p-3 sm:grid-cols-[1fr_1fr_1fr_1fr_auto]"
                  >
                    <Field label="Color">
                      <Input
                        list="color-options"
                        value={variant.color}
                        onChange={(event) => updateVariant(variant.id, "color", event.target.value)}
                      />
                    </Field>
                    <Field label="Thickness">
                      <Input
                        list="size-options"
                        value={variant.size}
                        onChange={(event) => updateVariant(variant.id, "size", event.target.value)}
                      />
                    </Field>
                    <Field label="Quantity">
                      <Input
                        type="number"
                        step="0.01"
                        value={variant.quantity}
                        onChange={(event) =>
                          updateVariant(variant.id, "quantity", event.target.value)
                        }
                      />
                    </Field>
                    <Field label="Unit">
                      <Input
                        value={variant.unit}
                        onChange={(event) => updateVariant(variant.id, "unit", event.target.value)}
                      />
                    </Field>
                    <div className="flex items-end gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        onClick={addVariant}
                        aria-label="Add variant"
                        title="Add variant"
                        className="rounded-lg"
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                      {variants.length > 1 && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => removeVariant(variant.id)}
                          aria-label={`Remove variant ${index + 1}`}
                          title={`Remove variant ${index + 1}`}
                          className="rounded-lg"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
                <datalist id="size-options">
                  {sizeOptions.map((option) => (
                    <option key={option} value={option} />
                  ))}
                </datalist>
                <datalist id="color-options">
                  {COLORS.map((option) => (
                    <option key={option} value={option} />
                  ))}
                </datalist>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <StatusTile
                  icon={CircleCheck}
                  label="Inventory sync status"
                  value="Ready to sync on save"
                />
                <StatusTile
                  icon={Boxes}
                  label="Stock update preview"
                  value={
                    totalQuantity > 0
                      ? `+${totalQuantity} ${unit || "pcs"} across ${variants.length} variant${
                          variants.length === 1 ? "" : "s"
                        }`
                      : stockPreview(nextStocks[0])
                  }
                />
              </div>
            </FormSection>

            <FormSection title="Payment Details">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Purchase Purpose">
                  <OptionSelect
                    value={purchasePurpose}
                    onChange={setPurchasePurpose}
                    options={PURCHASE_PURPOSES}
                  />
                </Field>
                <Field label="Payment Method">
                  <OptionSelect
                    value={paymentMethod}
                    onChange={setPaymentMethod}
                    options={PAYMENT_METHODS}
                  />
                </Field>
                <Field label="Paid By">
                  <OptionSelect value={paidBy} onChange={setPaidBy} options={PAID_BY} />
                </Field>
              </div>
            </FormSection>

            <FormSection title="Product Images">
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setProductDragActive(true);
                }}
                onDragLeave={() => setProductDragActive(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setProductDragActive(false);
                  addProductFiles(event.dataTransfer.files);
                }}
                className={cn(
                  "rounded-lg border border-dashed bg-card p-4 transition-all",
                  productDragActive && "border-accent bg-accent/5",
                )}
              >
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg py-6 text-center transition-colors hover:bg-secondary/70">
                  <ImageIcon className="mb-2 h-6 w-6 text-muted-foreground" />
                  <span className="text-sm font-medium">Drop product images here or browse</span>
                  <span className="mt-1 text-xs text-muted-foreground">JPG, PNG, or WEBP</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="hidden"
                    onChange={(event) => {
                      if (event.target.files) addProductFiles(event.target.files);
                      event.target.value = "";
                    }}
                  />
                </label>
              </div>

              {((editing?.product_images?.length ?? 0) > 0 || productImageDrafts.length > 0) && (
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {(editing?.product_images ?? [])
                    .filter((image) => !removedProductImageIds.has(image.id))
                    .map((image) => (
                      <ImageThumb
                        key={image.id}
                        url={image.image_url}
                        label={image.file_name || "Product image"}
                        onRemove={() =>
                          setRemovedProductImageIds((current) => new Set(current).add(image.id))
                        }
                      />
                    ))}
                  {productImageDrafts.map((draft) => (
                    <ImageThumb
                      key={draft.id}
                      url={draft.previewUrl}
                      label={draft.file.name}
                      onRemove={() =>
                        setProductImageDrafts((current) =>
                          current.filter((item) => item.id !== draft.id),
                        )
                      }
                    />
                  ))}
                </div>
              )}
            </FormSection>

            <FormSection title="Uploads & Notes">
              <Field label="Expense Image / Proof">
                <div
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragActive(false);
                    onFile(event.dataTransfer.files?.[0] ?? null);
                  }}
                  className={cn(
                    "rounded-lg border border-dashed bg-card p-4 transition-all",
                    dragActive && "border-accent bg-accent/5",
                  )}
                >
                  {preview ? (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                      <div className="flex h-32 w-full items-center justify-center overflow-hidden rounded-lg border bg-muted sm:w-40">
                        {preview.kind === "image" ? (
                          <img
                            src={preview.url}
                            alt="preview"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Receipt className="h-8 w-8 text-muted-foreground" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{preview.label}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Stored in the existing {BUCKET} bucket after save.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => onFile(null)}
                        className="rounded-lg"
                      >
                        <X className="mr-2 h-4 w-4" /> Remove
                      </Button>
                    </div>
                  ) : (
                    <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg py-8 text-center transition-colors hover:bg-secondary/70">
                      <Upload className="mb-2 h-6 w-6 text-muted-foreground" />
                      <span className="text-sm font-medium">Drop a file here or browse</span>
                      <span className="mt-1 text-xs text-muted-foreground">
                        JPG, PNG, WEBP, or PDF
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="hidden"
                        onChange={(event) => onFile(event.target.files?.[0] ?? null)}
                      />
                    </label>
                  )}
                </div>
              </Field>

              <Field label="Notes">
                <Textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={3}
                />
              </Field>
            </FormSection>
          </div>

          <DialogFooter className="sticky bottom-0 border-t bg-card/95 px-6 py-4 backdrop-blur">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
              className="rounded-lg"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-accent text-accent-foreground shadow-lg shadow-accent/20 hover:opacity-95"
            >
              {saving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <WalletCards className="mr-2 h-4 w-4" />
              )}
              {saving ? "Saving..." : editing ? "Update expense" : "Add expense"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-4 shadow-sm">
      <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}

function StatusTile({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof CircleCheck;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border bg-background p-3">
      <div className="rounded-md bg-success/10 p-2 text-success">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className="mt-0.5 truncate text-sm font-medium">{value}</p>
      </div>
    </div>
  );
}

function ImageThumb({
  url,
  label,
  onRemove,
}: {
  url: string;
  label: string;
  onRemove: () => void;
}) {
  return (
    <div className="rounded-lg border bg-background p-2">
      <div className="relative h-28 overflow-hidden rounded-md border bg-muted">
        <img src={url} alt={label} className="h-full w-full object-cover" />
        <Button
          type="button"
          size="icon"
          variant="secondary"
          onClick={onRemove}
          aria-label="Remove product image"
          title="Remove product image"
          className="absolute right-2 top-2 h-7 w-7 rounded-md"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
      <p className="mt-2 truncate text-xs font-medium">{label}</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}

function OptionSelect({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="rounded-lg bg-background transition-shadow focus:ring-2">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="rounded-lg">
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
