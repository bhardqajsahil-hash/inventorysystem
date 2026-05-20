import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronsUpDown,
  Download,
  FileText,
  Mail,
  MapPin,
  MoreVertical,
  NotebookText,
  PackagePlus,
  Paperclip,
  Pencil,
  Phone,
  Plus,
  Receipt,
  RefreshCcw,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  Truck,
  Upload,
  WalletCards,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentUserId } from "@/lib/auth";
import {
  PRICING_CATEGORY_CONFIGS,
  PRICING_CATEGORY_OPTIONS,
  getPricingCategoryConfig,
  isPricingCategory,
  type DealerPricingPayload,
  type DealerPricingRow,
  type PricingCategory,
} from "@/lib/dealer-pricing";
import { INR } from "@/lib/format";
import {
  buildDealerNotes,
  friendlyErrorMessage,
  parseVariantName,
  splitDealerNotes,
  type DealerMeta,
} from "@/lib/supabase-compat";
import { cn } from "@/lib/utils";
import { getLocalDealerMockRecord } from "@/mock/dealerMock";
import { withDealerPricingMockRows } from "@/mock/dealerPricingMock";
import { getDealerProfileMockImageUrl } from "@/mock/dealerProfileMock";

export const Route = createFileRoute("/_app/dealers/$id")({
  component: DealerDetailPage,
  errorComponent: DealerDetailError,
  pendingComponent: DealerDetailLoading,
});

const DEALER_BUCKET = "expense-files";
const ALL_FILTER_VALUE = "__all";
const FILE_CATEGORY_OPTIONS = [
  "Catalog",
  "Invoice",
  "Delivery Proof",
  "Reference File",
  "Other",
] as const;
const ISSUE_TYPES = ["Late delivery", "Wrong item", "Bad quality", "Damaged shipment", "Other"];
const SEVERITIES = ["low", "medium", "high", "critical"];
const COMMON_UNIT_OPTIONS = [
  "meter",
  "feet",
  "inch",
  "piece",
  "pack",
  "spool",
  "roll",
  "kg",
  "gram",
];
const PARACORD_UNIT_OPTIONS = ["meter", "feet", "spool"];
const PRICING_COLOR_OPTIONS = PRICING_CATEGORY_CONFIGS.Rope.colors;
const PRICING_MATERIAL_OPTIONS = PRICING_CATEGORY_CONFIGS.Rope.materials;
const PRICING_DIAMETER_OPTIONS = PRICING_CATEGORY_CONFIGS.Rope.diameters;
const NONE_OPTION_VALUE = "__none";

type Dealer = {
  id: string;
  dealer_name: string;
  company_name: string | null;
  contact_person: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  gst_number: string | null;
  website: string | null;
  categories_supplied: string[];
  notes: string | null;
  payment_terms: string | null;
  bank_details: string | null;
  is_active: boolean;
  created_at: string;
  quality_rating: number | null;
  reliability_rating: number | null;
  average_delivery_days: number | null;
  on_time_delivery_percent: number | null;
  supplier_priority: string;
  last_order_date: string | null;
  total_orders: number;
  total_amount_spent: number;
  preferred_supplier: boolean;
  profile_image_url: string | null;
};

type DealerRecord = Partial<Omit<Dealer, "id">> & {
  id?: string | null;
  dealer_id?: string | null;
};

type Supply = {
  id: string;
  created_at: string;
  item_name: string | null;
  variant_name: string | null;
  quantity: number | null;
  unit: string | null;
  cost: number | null;
  invoice_number: string | null;
  payment_status: string | null;
  supplied_on: string | null;
  notes: string | null;
};

type Pricing = DealerPricingRow;

type Issue = {
  id: string;
  created_at: string;
  updated_at: string;
  dealer_id: string;
  issue_type: string;
  description: string | null;
  severity: string;
  is_resolved: boolean;
  resolved_at: string | null;
};

type InventoryVariant = {
  id: string;
  inventory_id: string;
  color: string | null;
  size: string | null;
  material: string | null;
  unit: string | null;
  sku: string | null;
};

type InventoryItem = {
  id: string;
  category: string;
  product_type: string;
  unit: string;
  sku: string | null;
  inventory_variants: InventoryVariant[];
};

type PurchaseOrder = {
  id: string;
  created_at: string;
  updated_at: string;
  dealer_id: string;
  order_date: string;
  expected_delivery_date: string | null;
  delivered_date: string | null;
  item_summary: string;
  quantity: number | null;
  unit: string | null;
  total_amount: number | null;
  status: string;
  invoice_number: string | null;
  notes: string | null;
};

type Attachment = {
  id: string;
  dealer_id: string;
  file_name: string | null;
  file_url: string;
  storage_path?: string | null;
  file_type: string | null;
  created_at: string;
};

type FileCategory = (typeof FILE_CATEGORY_OPTIONS)[number];

type AttachmentUpload = {
  file: File;
  category: FileCategory;
};

type PricingPayload = DealerPricingPayload;

type IssuePayload = {
  issue_type: string;
  description: string | null;
  severity: string;
  is_resolved: boolean;
  resolved_at: string | null;
};

type OrderEvent = {
  id: string;
  source: "purchase_order" | "supply_history";
  sourceLabel: string;
  date: string;
  item: string;
  variant: string | null;
  quantity: number | null;
  unit: string | null;
  amount: number | null;
  status: string | null;
  invoiceNumber: string | null;
  notes: string | null;
};

function getDealerUuid(dealer: DealerRecord) {
  return dealer.id || dealer.dealer_id || null;
}

function normalizeDealer(dealer: DealerRecord): Dealer {
  const { meta, notes } = splitDealerNotes(dealer.notes);
  return {
    id: getDealerUuid(dealer) ?? "",
    dealer_name: dealer.dealer_name || "Unnamed dealer",
    company_name: dealer.company_name ?? meta.company_name ?? null,
    contact_person: dealer.contact_person ?? null,
    phone: dealer.phone ?? null,
    whatsapp: dealer.whatsapp ?? meta.whatsapp ?? null,
    email: dealer.email ?? null,
    address: dealer.address ?? null,
    gst_number: dealer.gst_number ?? meta.gst_number ?? null,
    website: dealer.website ?? meta.website ?? null,
    categories_supplied: Array.isArray(dealer.categories_supplied)
      ? dealer.categories_supplied
      : (meta.categories_supplied ?? []),
    notes: notes || null,
    payment_terms: dealer.payment_terms ?? meta.payment_terms ?? null,
    bank_details: dealer.bank_details ?? meta.bank_details ?? null,
    is_active: dealer.is_active ?? meta.is_active ?? true,
    created_at: dealer.created_at ?? new Date().toISOString(),
    quality_rating: dealer.quality_rating ?? meta.quality_rating ?? null,
    reliability_rating: dealer.reliability_rating ?? meta.reliability_rating ?? null,
    average_delivery_days: dealer.average_delivery_days ?? meta.average_delivery_days ?? null,
    on_time_delivery_percent:
      dealer.on_time_delivery_percent ?? meta.on_time_delivery_percent ?? null,
    supplier_priority: dealer.supplier_priority || meta.supplier_priority || "standard",
    last_order_date: dealer.last_order_date ?? meta.last_order_date ?? null,
    total_orders: Number(dealer.total_orders ?? meta.total_orders ?? 0),
    total_amount_spent: Number(dealer.total_amount_spent ?? meta.total_amount_spent ?? 0),
    preferred_supplier: dealer.preferred_supplier ?? meta.preferred_supplier ?? false,
    profile_image_url: dealer.profile_image_url ?? meta.profile_image_url ?? null,
  };
}

async function fetchRows<T>(
  request: PromiseLike<{ data: unknown; error: { message?: string } | null }>,
) {
  const { data, error } = await request;
  if (error) return [];
  return Array.isArray(data) ? (data as T[]) : [];
}

async function updateDealerMeta(
  dealerId: string,
  updater: (meta: DealerMeta, notes: string) => { meta: DealerMeta; notes?: string },
) {
  const { data, error: readError } = await supabase
    .from("dealers")
    .select("notes")
    .eq("id", dealerId)
    .maybeSingle();
  if (readError) throw readError;

  const current = splitDealerNotes(data?.notes);
  const next = updater(current.meta, current.notes);
  const { error } = await supabase
    .from("dealers")
    .update({ notes: buildDealerNotes(next.notes ?? current.notes, next.meta) })
    .eq("id", dealerId);
  if (error) throw error;
}

function DealerDetailPage() {
  const { id } = Route.useParams();
  const dealerId = id.trim();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const [pricingOpen, setPricingOpen] = useState(false);
  const [editingPricing, setEditingPricing] = useState<Pricing | null>(null);
  const [pricingSearch, setPricingSearch] = useState("");
  const [pricingCategoryFilter, setPricingCategoryFilter] = useState(ALL_FILTER_VALUE);
  const [pricingProductTypeFilter, setPricingProductTypeFilter] = useState(ALL_FILTER_VALUE);
  const [pricingColorFilter, setPricingColorFilter] = useState(ALL_FILTER_VALUE);
  const [pricingMaterialFilter, setPricingMaterialFilter] = useState(ALL_FILTER_VALUE);
  const [pricingSizeFilter, setPricingSizeFilter] = useState(ALL_FILTER_VALUE);
  const [pricingSurfaceFilter, setPricingSurfaceFilter] = useState(ALL_FILTER_VALUE);
  const [issueOpen, setIssueOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [attachmentToDelete, setAttachmentToDelete] = useState<Attachment | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["dealer", dealerId],
    queryFn: async () => {
      if (!dealerId) throw new Error("Missing dealer id in route");

      const localMockDealer = getLocalDealerMockRecord(dealerId);
      if (localMockDealer) {
        return {
          dealer: normalizeDealer(localMockDealer as DealerRecord),
          history: [] as Supply[],
          attachments: [] as Attachment[],
          pricing: withDealerPricingMockRows(dealerId, []),
          issues: [] as Issue[],
          purchaseOrders: [] as PurchaseOrder[],
          inventory: [] as InventoryItem[],
        };
      }

      const { data: dealer, error: dealerError } = await supabase
        .from("dealers")
        .select("*")
        .eq("id", dealerId)
        .maybeSingle();
      if (dealerError) throw dealerError;
      const dealerRecord = dealer ?? null;
      if (!dealerRecord) return null;

      const dealerUuid = getDealerUuid(dealerRecord as DealerRecord) ?? dealerId;

      const dealerNotes = splitDealerNotes((dealerRecord as DealerRecord).notes);
      const [purchaseRows, inventoryRows, variantRows] = await Promise.all([
        fetchRows<{
          id: string;
          dealer_id: string | null;
          inventory_id: string | null;
          variant_id: string | null;
          quantity: number;
          buying_price: number;
          total_amount: number | null;
          purchase_date: string | null;
          notes: string | null;
          created_at: string | null;
        }>(
          supabase
            .from("purchases")
            .select("*")
            .eq("dealer_id", dealerUuid)
            .order("purchase_date", { ascending: false })
            .order("created_at", { ascending: false }),
        ),
        fetchRows<{
          id: string;
          category: string | null;
          product_name: string;
        }>(
          supabase
            .from("inventory")
            .select("id, category, product_name")
            .order("product_name", { ascending: true }),
        ),
        fetchRows<{
          id: string;
          inventory_id: string;
          variant_name: string;
          sku: string | null;
        }>(
          supabase
            .from("inventory_variants")
            .select("id, inventory_id, variant_name, sku")
            .order("created_at", { ascending: true }),
        ),
      ]);

      const variantsByInventory = new Map<string, InventoryVariant[]>();
      variantRows.forEach((variant) => {
        const parsed = parseVariantName(variant.variant_name);
        variantsByInventory.set(variant.inventory_id, [
          ...(variantsByInventory.get(variant.inventory_id) ?? []),
          {
            id: variant.id,
            inventory_id: variant.inventory_id,
            color: parsed.color,
            size: parsed.size,
            material: parsed.material,
            unit: "pcs",
            sku: variant.sku,
          },
        ]);
      });
      const purchaseOrders: PurchaseOrder[] = purchaseRows.map((row) => ({
        id: row.id,
        created_at: row.created_at || new Date().toISOString(),
        updated_at: row.created_at || new Date().toISOString(),
        dealer_id: row.dealer_id || dealerUuid,
        order_date:
          row.purchase_date ||
          row.created_at?.slice(0, 10) ||
          new Date().toISOString().slice(0, 10),
        expected_delivery_date: null,
        delivered_date: row.purchase_date,
        item_summary:
          row.notes?.split("\n").find((line) => !line.startsWith("expense:")) || "Purchase",
        quantity: row.quantity,
        unit: "pcs",
        total_amount: row.total_amount ?? row.buying_price * row.quantity,
        status: "received",
        invoice_number: null,
        notes: row.notes,
      }));

      return {
        dealer: normalizeDealer(dealerRecord as DealerRecord),
        history: [] as Supply[],
        attachments: ((dealerNotes.meta.attachments ?? []) as Attachment[]).sort(
          (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
        ),
        pricing: withDealerPricingMockRows(
          dealerUuid,
          (dealerNotes.meta.pricing ?? []) as Pricing[],
        ),
        issues: ((dealerNotes.meta.issues ?? []) as Issue[]).sort(
          (a, b) =>
            Number(a.is_resolved) - Number(b.is_resolved) ||
            Date.parse(b.created_at) - Date.parse(a.created_at),
        ),
        purchaseOrders,
        inventory: inventoryRows.map((item) => ({
          id: item.id,
          category: item.category || "Miscellaneous",
          product_type: item.product_name,
          unit: "pcs",
          sku: null,
          inventory_variants: variantsByInventory.get(item.id) ?? [],
        })),
      };
    },
  });

  const orderEvents = useMemo<OrderEvent[]>(() => {
    const purchaseOrders = data?.purchaseOrders ?? [];
    const history = data?.history ?? [];
    return [
      ...purchaseOrders.map((order) => ({
        id: order.id,
        source: "purchase_order" as const,
        sourceLabel: "Purchase order",
        date: order.order_date || order.created_at,
        item: order.item_summary,
        variant: null,
        quantity: order.quantity,
        unit: order.unit,
        amount: order.total_amount,
        status: order.status,
        invoiceNumber: order.invoice_number,
        notes: order.notes,
      })),
      ...history.map((row) => ({
        id: row.id,
        source: "supply_history" as const,
        sourceLabel: "Supply record",
        date: row.supplied_on || row.created_at,
        item: row.item_name || "Item not set",
        variant: row.variant_name,
        quantity: row.quantity,
        unit: row.unit,
        amount: row.cost,
        status: row.payment_status,
        invoiceNumber: row.invoice_number,
        notes: row.notes,
      })),
    ].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  }, [data?.history, data?.purchaseOrders]);

  const analytics = useMemo(() => {
    const dealer = data?.dealer;
    const purchaseOrders = data?.purchaseOrders ?? [];
    const history = data?.history ?? [];
    const issues = data?.issues ?? [];
    const totalSpentFromOrders = purchaseOrders.reduce(
      (sum, row) => sum + Number(row.total_amount || 0),
      0,
    );
    const totalSpentFromHistory = history.reduce((sum, row) => sum + Number(row.cost || 0), 0);
    const deliveredOrders = purchaseOrders.filter(
      (order) => order.order_date && order.delivered_date,
    );
    const computedAverageDays = average(
      deliveredOrders.map((order) =>
        daysBetween(order.order_date, order.delivered_date || order.order_date),
      ),
    );
    const ordersWithDueDates = purchaseOrders.filter(
      (order) => order.expected_delivery_date && order.delivered_date,
    );
    const computedOnTime =
      ordersWithDueDates.length > 0
        ? (ordersWithDueDates.filter(
            (order) =>
              Date.parse(order.delivered_date || "") <=
              Date.parse(order.expected_delivery_date || ""),
          ).length /
            ordersWithDueDates.length) *
          100
        : null;

    return {
      totalOrders: dealer?.total_orders || purchaseOrders.length || history.length,
      totalSpent:
        Number(dealer?.total_amount_spent || 0) || totalSpentFromOrders || totalSpentFromHistory,
      lastOrder: dealer?.last_order_date || orderEvents[0]?.date || null,
      averageDeliveryDays: dealer?.average_delivery_days ?? computedAverageDays,
      onTimePercent: dealer?.on_time_delivery_percent ?? computedOnTime,
      openIssues: issues.filter((issue) => !issue.is_resolved).length,
      preferredSupplier: Boolean(dealer?.preferred_supplier),
    };
  }, [data?.dealer, data?.history, data?.issues, data?.purchaseOrders, orderEvents]);

  const noteCards = useMemo(
    () => parseDealerNotes(data?.dealer.notes ?? null, data?.dealer.created_at ?? null),
    [data?.dealer.created_at, data?.dealer.notes],
  );

  const pricingFilterOptions = useMemo(() => {
    const rows = data?.pricing ?? [];
    return {
      categories: buildPricingFacetOptions(rows, (row) => resolvePricingCategory(row)),
      productTypes: buildPricingFacetOptions(rows, getPricingProductType),
      colors: buildPricingFacetOptions(rows, (row) => getPricingDisplayParts(row).color),
      materials: buildPricingFacetOptions(rows, (row) => getPricingDisplayParts(row).material),
      sizes: buildPricingFacetOptions(rows, (row) => getPricingDisplayParts(row).size),
      surfaceTypes: buildPricingFacetOptions(
        rows,
        (row) => getPricingDisplayParts(row).surfaceType,
      ),
    };
  }, [data?.pricing]);

  const filteredPricing = useMemo(
    () =>
      filterPricingRows(data?.pricing ?? [], {
        category: pricingCategoryFilter,
        color: pricingColorFilter,
        material: pricingMaterialFilter,
        productType: pricingProductTypeFilter,
        size: pricingSizeFilter,
        surfaceType: pricingSurfaceFilter,
        search: pricingSearch,
      }),
    [
      data?.pricing,
      pricingCategoryFilter,
      pricingColorFilter,
      pricingMaterialFilter,
      pricingProductTypeFilter,
      pricingSearch,
      pricingSizeFilter,
      pricingSurfaceFilter,
    ],
  );

  const pricingDetailHeading = useMemo(
    () => getPricingTableDetailHeading(filteredPricing, pricingCategoryFilter),
    [filteredPricing, pricingCategoryFilter],
  );

  const updateNotes = useMutation({
    mutationFn: async () => {
      const { data: rawDealer, error: readError } = await supabase
        .from("dealers")
        .select("notes")
        .eq("id", dealerId)
        .maybeSingle();
      if (readError) throw readError;
      const current = splitDealerNotes(rawDealer?.notes);
      const existing = current.notes.trim();
      const nextNote = `${new Date().toISOString()} \u2022 ${note.trim()}`;
      const next = [nextNote, existing].filter(Boolean).join("\n\n");
      const { error: updateError } = await supabase
        .from("dealers")
        .update({ notes: buildDealerNotes(next, current.meta) })
        .eq("id", dealerId);
      if (updateError) throw updateError;
    },
    onSuccess: () => {
      setNote("");
      qc.invalidateQueries({ queryKey: ["dealer", dealerId] });
      qc.invalidateQueries({ queryKey: ["dealers"] });
      toast.success("Note added");
    },
    onError: (err) => toast.error(friendlyErrorMessage(err, "Could not add note")),
  });

  const uploadAttachment = useMutation({
    mutationFn: async ({ file, category }: AttachmentUpload) => {
      const path = `${dealerId}/${crypto.randomUUID()}-${file.name}`;
      logDealerFileOperation("upload", path);
      const { error: uploadError } = await supabase.storage.from(DEALER_BUCKET).upload(path, file, {
        cacheControl: "3600",
        upsert: false,
      });
      if (uploadError) throw uploadError;
      logDealerFileOperation("getPublicUrl", path);
      const { data: publicUrl } = supabase.storage.from(DEALER_BUCKET).getPublicUrl(path);
      await updateDealerMeta(dealerId, (meta, notes) => {
        const attachments = [
          ...((meta.attachments ?? []) as Attachment[]),
          {
            id: crypto.randomUUID(),
            dealer_id: dealerId,
            file_name: file.name,
            file_type: buildAttachmentFileTypeMetadata(file, category),
            file_url: publicUrl.publicUrl,
            storage_path: path,
            created_at: new Date().toISOString(),
          },
        ];
        return { meta: { ...meta, attachments }, notes };
      });
    },
    onSuccess: () => {
      setUploadOpen(false);
      qc.invalidateQueries({ queryKey: ["dealer", dealerId] });
      toast.success("File uploaded");
    },
    onError: (err) => toast.error(friendlyErrorMessage(err, "Upload failed")),
  });

  const deleteAttachment = useMutation({
    mutationFn: async (file: Attachment) => {
      const storagePath = getAttachmentStoragePath(file);
      if (!storagePath) throw new Error("Could not find this file in storage");

      logDealerFileOperation("delete", storagePath, file);
      const { error: storageError } = await supabase.storage
        .from(DEALER_BUCKET)
        .remove([storagePath]);
      if (storageError) throw storageError;

      await updateDealerMeta(dealerId, (meta, notes) => ({
        meta: {
          ...meta,
          attachments: ((meta.attachments ?? []) as Attachment[]).filter(
            (attachment) => attachment.id !== file.id,
          ),
        },
        notes,
      }));
    },
    onSuccess: () => {
      setAttachmentToDelete(null);
      qc.invalidateQueries({ queryKey: ["dealer", dealerId] });
      toast.success("File deleted successfully");
    },
    onError: (err) => toast.error(friendlyErrorMessage(err, "Could not delete file")),
  });

  const savePricing = useMutation({
    mutationFn: async ({
      pricingId,
      payload,
    }: {
      pricingId: string | null;
      payload: PricingPayload;
    }) => {
      const now = new Date().toISOString();
      if (pricingId) {
        await updateDealerMeta(dealerId, (meta, notes) => ({
          meta: {
            ...meta,
            pricing: ((meta.pricing ?? []) as Pricing[]).map((row) =>
              row.id === pricingId ? { ...row, ...payload, updated_at: now } : row,
            ),
          },
          notes,
        }));
        return;
      }

      await updateDealerMeta(dealerId, (meta, notes) => ({
        meta: {
          ...meta,
          pricing: [
            ...((meta.pricing ?? []) as Pricing[]),
            {
              ...payload,
              id: crypto.randomUUID(),
              dealer_id: dealerId,
              created_at: now,
              updated_at: now,
            },
          ],
        },
        notes,
      }));
    },
    onSuccess: () => {
      setPricingOpen(false);
      setEditingPricing(null);
      qc.invalidateQueries({ queryKey: ["dealer", dealerId] });
      toast.success("Pricing saved");
    },
    onError: (err) => toast.error(friendlyErrorMessage(err, "Could not save pricing")),
  });

  const addIssue = useMutation({
    mutationFn: async (payload: IssuePayload) => {
      const now = new Date().toISOString();
      await updateDealerMeta(dealerId, (meta, notes) => ({
        meta: {
          ...meta,
          issues: [
            ...((meta.issues ?? []) as Issue[]),
            {
              ...payload,
              id: crypto.randomUUID(),
              dealer_id: dealerId,
              created_at: now,
              updated_at: now,
            },
          ],
        },
        notes,
      }));
    },
    onSuccess: () => {
      setIssueOpen(false);
      qc.invalidateQueries({ queryKey: ["dealer", dealerId] });
      qc.invalidateQueries({ queryKey: ["dealers"] });
      toast.success("Issue logged");
    },
    onError: (err) => toast.error(friendlyErrorMessage(err, "Could not add issue")),
  });

  const toggleIssue = useMutation({
    mutationFn: async (issue: Issue) => {
      const nextResolved = !issue.is_resolved;
      const now = new Date().toISOString();
      await updateDealerMeta(dealerId, (meta, notes) => ({
        meta: {
          ...meta,
          issues: ((meta.issues ?? []) as Issue[]).map((row) =>
            row.id === issue.id
              ? {
                  ...row,
                  is_resolved: nextResolved,
                  resolved_at: nextResolved ? now : null,
                  updated_at: now,
                }
              : row,
          ),
        },
        notes,
      }));
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dealer", dealerId] });
      qc.invalidateQueries({ queryKey: ["dealers"] });
    },
    onError: (err) => toast.error(friendlyErrorMessage(err, "Could not update issue")),
  });

  const reorderPrevious = useMutation({
    mutationFn: async () => {
      const previous = orderEvents[0];
      if (!previous) throw new Error("No previous order to reorder");
      const userId = await getCurrentUserId();
      const quantity = Number(previous.quantity || 1);
      const totalAmount = Number(previous.amount || 0);
      const { error: insertError } = await supabase.from("purchases").insert({
        dealer_id: dealerId,
        quantity,
        buying_price: quantity > 0 ? totalAmount / quantity : totalAmount,
        total_amount: previous.amount,
        purchase_date: new Date().toISOString().slice(0, 10),
        notes: `Reordered from ${previous.sourceLabel.toLowerCase()} dated ${formatDateOnly(previous.date)}`,
        created_by: userId,
      });
      if (insertError) throw insertError;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dealer", dealerId] });
      qc.invalidateQueries({ queryKey: ["dealers"] });
      toast.success("Reorder created");
    },
    onError: (err) => toast.error(friendlyErrorMessage(err, "Could not reorder")),
  });

  const deleteDealer = useMutation({
    mutationFn: async () => {
      await deleteDealerWithRelatedRows(dealerId);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dealers"] });
      qc.removeQueries({ queryKey: ["dealer", dealerId] });
      toast.success("Supplier deleted");
      navigate({ to: "/dealers", replace: true });
    },
    onError: (err) => toast.error(friendlyErrorMessage(err, "Could not delete supplier")),
  });

  if (isLoading) {
    return <DealerDetailLoading />;
  }

  if (error) {
    return <DealerInlineError message={error.message || "Could not load this dealer."} />;
  }

  if (!data) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-16 text-center">
          <Building2 className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
          <p className="text-xl font-semibold">Dealer not found</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            No dealer record exists for this route ID.
          </p>
          <Button asChild variant="ghost" className="mt-3">
            <Link to="/dealers">Back to Dealers</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { dealer, pricing, issues, attachments, inventory } = data;
  const supplierName = dealer.company_name || dealer.dealer_name;
  const dealerProfileImageUrl =
    dealer.profile_image_url || getDealerProfileMockImageUrl(dealer.id, supplierName);
  const categoryLabel = dealer.categories_supplied[0] || "Uncategorized";
  const recentOrderEvents = orderEvents.slice(0, 3);
  const recentAttachments = attachments.slice(0, 3);
  const catalogAttachments = attachments.filter(
    (file) => getAttachmentCategory(file) === "Catalog",
  );
  const recentCatalogAttachments = catalogAttachments.slice(0, 4);
  const groupedAttachments = groupAttachmentsByCategory(attachments);
  const recentNotes = noteCards.slice(0, 3);
  const openIssues = issues.filter((issue) => !issue.is_resolved);
  const latestIssue = openIssues[0] ?? issues[0] ?? null;

  return (
    <div className="mx-auto max-w-[1480px] space-y-3 pb-8">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/dealers">
          <ArrowLeft className="h-4 w-4" /> Suppliers
        </Link>
      </Button>

      <Card className="overflow-hidden rounded-lg border-white/80 bg-card shadow-[0_14px_40px_rgba(15,23,42,0.07)]">
        <CardContent className="p-0">
          <div className="grid gap-4 p-4 lg:grid-cols-[1fr_290px] xl:p-5">
            <div className="flex min-w-0 gap-4">
              {dealerProfileImageUrl ? (
                <img
                  src={dealerProfileImageUrl}
                  alt=""
                  className="h-20 w-20 shrink-0 rounded-full object-cover shadow-sm ring-2 ring-accent/20 sm:h-24 sm:w-24"
                />
              ) : (
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent/75 via-accent to-amber-500 text-2xl font-semibold text-white shadow-sm sm:h-24 sm:w-24 sm:text-3xl">
                  {getInitials(supplierName)}
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-3">
                <div className="min-w-0">
                  <h1 className="truncate text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">
                    {supplierName}
                  </h1>
                  <p className="mt-0.5 text-sm font-medium text-muted-foreground">
                    Supplier profile
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <MetaItem label="Dealer ID" value={dealer.id.slice(0, 8) || "Not set"} />
                  <span className="hidden h-1 w-1 rounded-full bg-muted-foreground/40 sm:block" />
                  <MetaItem label="Joined" value={formatDateOnly(dealer.created_at)} />
                  <span className="hidden h-1 w-1 rounded-full bg-muted-foreground/40 sm:block" />
                  <MetaItem label="Category" value={categoryLabel} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge className={priorityClass(dealer.supplier_priority)}>
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {formatPriority(dealer.supplier_priority)}
                  </Badge>
                  {dealer.preferred_supplier && (
                    <Badge className="gap-1 rounded-md border border-accent/20 bg-accent/10 text-accent hover:bg-accent/10">
                      <Star className="h-3.5 w-3.5" />
                      Preferred supplier
                    </Badge>
                  )}
                  <Badge
                    variant="outline"
                    className={cn(
                      "gap-1 rounded-md",
                      dealer.is_active
                        ? "border-success/25 bg-success/10 text-success"
                        : "border-muted bg-muted/60 text-muted-foreground",
                    )}
                  >
                    <span className="h-2 w-2 rounded-full bg-current" />
                    {dealer.is_active ? "Active" : "Inactive"}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="rounded-lg border bg-background/80 p-3 shadow-sm">
              <div className="mb-3 flex items-center gap-2 text-sm font-medium">
                <Paperclip className="h-4 w-4 text-muted-foreground" />
                Supplied product tags
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(dealer.categories_supplied ?? []).map((tag) => (
                  <Badge key={tag} variant="secondary" className="rounded-md px-2 py-1">
                    {tag}
                  </Badge>
                ))}
                {(dealer.categories_supplied?.length ?? 0) === 0 && (
                  <span className="text-sm text-muted-foreground">No supplied product tags</span>
                )}
              </div>
            </div>
          </div>

          <div className="border-t px-4 py-3 xl:px-5">
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              <HeroFact icon={Star} label="Quality" value={formatRating(dealer.quality_rating)} />
              <HeroFact
                icon={Phone}
                label="Contact"
                value={dealer.phone || dealer.email || "Not set"}
              />
              <HeroFact icon={FileText} label="Terms" value={dealer.payment_terms || "Not set"} />
              <HeroFact
                icon={CalendarDays}
                label="Last order"
                value={analytics.lastOrder ? formatDateOnly(analytics.lastOrder) : "No orders"}
              />
              <HeroFact
                icon={Truck}
                label="Avg delivery"
                value={formatDays(analytics.averageDeliveryDays)}
              />
              <HeroFact
                icon={CheckCircle2}
                label="On-time"
                value={formatPercent(analytics.onTimePercent)}
              />
              <HeroFact
                icon={Mail}
                label="Email"
                value={dealer.email || dealer.whatsapp || "Not set"}
              />
              <HeroFact
                icon={AlertTriangle}
                label="Open issues"
                value={analytics.openIssues.toString()}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 border-t bg-muted/15 px-4 py-3 xl:px-5">
            <Button
              size="sm"
              variant="outline"
              disabled={orderEvents.length === 0 || reorderPrevious.isPending}
              onClick={() => reorderPrevious.mutate()}
              className="h-9 rounded-md bg-card px-3 shadow-sm"
            >
              <RefreshCcw className="h-4 w-4" /> Reorder previous items
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setEditingPricing(null);
                setPricingOpen(true);
              }}
              className="h-9 rounded-md bg-card px-3 shadow-sm"
            >
              <PackagePlus className="h-4 w-4" /> Add pricing
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIssueOpen(true)}
              className="h-9 rounded-md bg-card px-3 shadow-sm"
            >
              <AlertTriangle className="h-4 w-4" /> Add issue
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setUploadOpen(true)}
              className="h-9 rounded-md bg-card px-3 shadow-sm"
            >
              <Upload className="h-4 w-4" /> Upload file
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setDeleteOpen(true)}
              className="h-9 rounded-md border-destructive/30 bg-card px-3 text-destructive shadow-sm hover:bg-destructive/10 hover:text-destructive sm:ml-2"
            >
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="overview" className="space-y-3">
        <div className="overflow-x-auto rounded-lg border bg-card px-2 py-2 shadow-sm">
          <TabsList className="h-auto min-w-max justify-start rounded-full bg-muted/60 p-1">
            <TabsTrigger value="overview" className="rounded-full px-4 py-1.5">
              Overview
            </TabsTrigger>
            <TabsTrigger value="pricing" className="rounded-full px-4 py-1.5">
              Pricing
            </TabsTrigger>
            <TabsTrigger value="orders" className="rounded-full px-4 py-1.5">
              Orders
            </TabsTrigger>
            <TabsTrigger value="issues" className="rounded-full px-4 py-1.5">
              Issues
            </TabsTrigger>
            <TabsTrigger value="files" className="rounded-full px-4 py-1.5">
              Files
            </TabsTrigger>
            <TabsTrigger value="notes" className="rounded-full px-4 py-1.5">
              Notes
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview" className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-6">
            <MetricChip icon={WalletCards} label="Total spent" value={INR(analytics.totalSpent)} />
            <MetricChip
              icon={Receipt}
              label="Total orders"
              value={analytics.totalOrders.toLocaleString("en-IN")}
            />
            <MetricChip
              icon={CalendarDays}
              label="Last order"
              value={analytics.lastOrder ? formatDateOnly(analytics.lastOrder) : "No orders"}
            />
            <MetricChip
              icon={Truck}
              label="Avg delivery"
              value={formatDays(analytics.averageDeliveryDays)}
            />
            <MetricChip
              icon={CheckCircle2}
              label="On time"
              value={formatPercent(analytics.onTimePercent)}
            />
            <MetricChip
              icon={ShieldCheck}
              label="Preferred"
              value={analytics.preferredSupplier ? "Yes" : "No"}
            />
          </div>

          <div className="grid gap-3 xl:grid-cols-[1.06fr_.94fr]">
            <div className="space-y-3">
              <DashboardPanel
                title="Recent orders"
                icon={Receipt}
                action={orderEvents.length > 3 ? "View all orders" : undefined}
              >
                {recentOrderEvents.length === 0 ? (
                  <CompactEmpty icon={Receipt} title="No purchase history" />
                ) : (
                  <div className="divide-y">
                    {recentOrderEvents.map((event) => (
                      <RecentOrderRow key={`${event.source}-${event.id}`} event={event} />
                    ))}
                  </div>
                )}
              </DashboardPanel>

              <DashboardPanel
                title="Files & invoices"
                icon={Paperclip}
                action={attachments.length > 3 ? "View all files" : undefined}
              >
                {recentAttachments.length === 0 ? (
                  <CompactEmpty icon={Paperclip} title="No files uploaded" />
                ) : (
                  <div className="divide-y">
                    {recentAttachments.map((file) => (
                      <FileRow key={file.id} file={file} onDelete={setAttachmentToDelete} />
                    ))}
                  </div>
                )}
              </DashboardPanel>

              <DashboardPanel
                title="Catalog files"
                icon={FileText}
                action={catalogAttachments.length > 4 ? "View all files" : undefined}
              >
                {recentCatalogAttachments.length === 0 ? (
                  <CompactEmpty icon={FileText} title="No catalog files" />
                ) : (
                  <div className="divide-y">
                    {recentCatalogAttachments.map((file) => (
                      <CatalogFileRow key={file.id} file={file} />
                    ))}
                  </div>
                )}
              </DashboardPanel>

              <DashboardPanel title="Supplier profile" icon={Building2}>
                <div className="grid gap-2 text-sm sm:grid-cols-2">
                  <InfoLine label="Contact person" value={dealer.contact_person} />
                  <InfoLine label="Phone" value={dealer.phone} />
                  <InfoLine label="WhatsApp" value={dealer.whatsapp} />
                  <InfoLine label="Email" value={dealer.email} />
                  <InfoLine label="GST" value={dealer.gst_number} />
                  <InfoLine label="Website" value={dealer.website} />
                  <InfoLine label="Reliability" value={formatRating(dealer.reliability_rating)} />
                  <InfoLine
                    label="Payment info"
                    value={dealer.payment_terms || dealer.bank_details}
                  />
                </div>
                <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <InfoBlock icon={MapPin} label="Address" value={dealer.address} />
                  <InfoBlock
                    icon={FileText}
                    label="Payment info"
                    value={dealer.bank_details || dealer.payment_terms}
                  />
                </div>
              </DashboardPanel>
            </div>

            <div className="space-y-3">
              <DashboardPanel
                title="Supplier notes & activity"
                icon={NotebookText}
                action={noteCards.length > 3 ? "View all activity" : undefined}
              >
                <div className="space-y-2">
                  <ActivityRow
                    icon={Pencil}
                    title="Profile updated"
                    description="Supplier profile information is synced from this record."
                    date={formatDateOnly(dealer.created_at)}
                  />
                  <ActivityRow
                    icon={PackagePlus}
                    title={pricing.length > 0 ? "Pricing available" : "Pricing not added"}
                    description={
                      pricing[0]
                        ? `${pricing[0].item} at ${formatPricePerUnit(pricing[0].price, pricing[0].unit)}`
                        : "No pricing has been added for this supplier yet."
                    }
                    date={
                      pricing[0]
                        ? formatDateOnly(pricing[0].created_at)
                        : formatDateOnly(dealer.created_at)
                    }
                  />
                  {recentNotes.map((entry, index) => (
                    <ActivityRow
                      key={`${entry.timestamp || "note"}-${index}`}
                      icon={NotebookText}
                      title="Note added"
                      description={truncateText(entry.text.replace(/\s+/g, " "), 96)}
                      date={entry.timestamp ? formatDateOnly(entry.timestamp) : "Saved note"}
                    />
                  ))}
                </div>
              </DashboardPanel>

              <DashboardPanel title="Issue overview" icon={AlertTriangle}>
                {latestIssue ? (
                  <div className="rounded-lg border bg-background px-3 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{latestIssue.issue_type}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {latestIssue.is_resolved ? "Resolved" : "Open"} since{" "}
                          {formatDateOnly(latestIssue.created_at)}
                        </p>
                      </div>
                      <Badge className={severityClass(latestIssue.severity)}>
                        {formatPriority(latestIssue.severity)}
                      </Badge>
                    </div>
                    <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">
                      {latestIssue.description || "No description added."}
                    </p>
                  </div>
                ) : (
                  <div className="py-3">
                    <CompactEmpty
                      icon={CheckCircle2}
                      title="No active issues"
                      description="All good. There are no issues to resolve."
                    />
                  </div>
                )}
              </DashboardPanel>

              <DashboardPanel title="Operating memory" icon={NotebookText}>
                <div className="space-y-2">
                  <MemoryRow
                    label="Open supplier issues"
                    value={analytics.openIssues.toString()}
                    detail={analytics.openIssues > 0 ? "Needs follow-up" : "No unresolved issues"}
                  />
                  <MemoryRow
                    label="Pricing rows"
                    value={pricing.length.toLocaleString("en-IN")}
                    detail={
                      pricing[0]
                        ? `${pricing[0].item} ${formatPricePerUnit(pricing[0].price, pricing[0].unit)}`
                        : "No pricing added"
                    }
                  />
                  <MemoryRow
                    label="Invoices/files"
                    value={attachments.length.toLocaleString("en-IN")}
                    detail={
                      attachments[0]
                        ? attachments[0].file_name || "Latest attachment"
                        : "No files uploaded"
                    }
                  />
                </div>
              </DashboardPanel>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="pricing" className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Pricing history</h2>
              <p className="text-sm text-muted-foreground">
                Manual supplier price per unit for received quotes and invoices.
              </p>
            </div>
            <Button
              size="sm"
              className="bg-accent text-accent-foreground hover:opacity-95"
              onClick={() => {
                setEditingPricing(null);
                setPricingOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Add pricing
            </Button>
          </div>
          {pricing.length === 0 ? (
            <EmptyState
              icon={PackagePlus}
              title="No pricing recorded"
              description="Add real supplier prices as you receive quotes or invoices."
            />
          ) : (
            <div className="space-y-3">
              <Card className="rounded-lg border-white/80 bg-card shadow-sm">
                <CardContent className="p-3">
                  <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_repeat(6,minmax(132px,160px))]">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        value={pricingSearch}
                        onChange={(event) => setPricingSearch(event.target.value)}
                        placeholder="Search pricing..."
                        aria-label="Search pricing"
                        className="h-10 rounded-lg bg-background pl-9"
                      />
                    </div>
                    <Select value={pricingCategoryFilter} onValueChange={setPricingCategoryFilter}>
                      <SelectTrigger
                        aria-label="Filter pricing by category"
                        className="h-10 rounded-lg bg-background"
                      >
                        <SelectValue placeholder="Category" />
                      </SelectTrigger>
                      <SelectContent className="rounded-lg">
                        <SelectItem value={ALL_FILTER_VALUE}>Any category</SelectItem>
                        {pricingFilterOptions.categories.map((category) => (
                          <SelectItem key={category} value={category}>
                            {category}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select
                      value={pricingProductTypeFilter}
                      onValueChange={setPricingProductTypeFilter}
                    >
                      <SelectTrigger
                        aria-label="Filter pricing by product type"
                        className="h-10 rounded-lg bg-background"
                      >
                        <SelectValue placeholder="Product type" />
                      </SelectTrigger>
                      <SelectContent className="rounded-lg">
                        <SelectItem value={ALL_FILTER_VALUE}>Any product type</SelectItem>
                        {pricingFilterOptions.productTypes.map((productType) => (
                          <SelectItem key={productType} value={productType}>
                            {productType}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={pricingMaterialFilter} onValueChange={setPricingMaterialFilter}>
                      <SelectTrigger
                        aria-label="Filter pricing by material"
                        className="h-10 rounded-lg bg-background"
                      >
                        <SelectValue placeholder="Material" />
                      </SelectTrigger>
                      <SelectContent className="rounded-lg">
                        <SelectItem value={ALL_FILTER_VALUE}>Any material</SelectItem>
                        {pricingFilterOptions.materials.map((material) => (
                          <SelectItem key={material} value={material}>
                            {material}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={pricingColorFilter} onValueChange={setPricingColorFilter}>
                      <SelectTrigger
                        aria-label="Filter pricing by color"
                        className="h-10 rounded-lg bg-background"
                      >
                        <SelectValue placeholder="Color" />
                      </SelectTrigger>
                      <SelectContent className="rounded-lg">
                        <SelectItem value={ALL_FILTER_VALUE}>Any color</SelectItem>
                        {pricingFilterOptions.colors.map((color) => (
                          <SelectItem key={color} value={color}>
                            {color}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={pricingSizeFilter} onValueChange={setPricingSizeFilter}>
                      <SelectTrigger
                        aria-label="Filter pricing by rope size"
                        className="h-10 rounded-lg bg-background"
                      >
                        <SelectValue placeholder="Rope size" />
                      </SelectTrigger>
                      <SelectContent className="rounded-lg">
                        <SelectItem value={ALL_FILTER_VALUE}>Any rope size</SelectItem>
                        {pricingFilterOptions.sizes.map((size) => (
                          <SelectItem key={size} value={size}>
                            {size}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={pricingSurfaceFilter} onValueChange={setPricingSurfaceFilter}>
                      <SelectTrigger
                        aria-label="Filter pricing by surface type"
                        className="h-10 rounded-lg bg-background"
                      >
                        <SelectValue placeholder="Surface" />
                      </SelectTrigger>
                      <SelectContent className="rounded-lg">
                        <SelectItem value={ALL_FILTER_VALUE}>Any surface</SelectItem>
                        {pricingFilterOptions.surfaceTypes.map((surfaceType) => (
                          <SelectItem key={surfaceType} value={surfaceType}>
                            {surfaceType}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-lg border-white/80 bg-card shadow-sm">
                <CardContent className="p-0">
                  <Table className="min-w-[900px] table-fixed">
                    <TableHeader className="bg-muted/50">
                      <TableRow>
                        <TableHead className="w-[13%]">Category</TableHead>
                        <TableHead className="w-[20%]">Product type</TableHead>
                        <TableHead className="w-[28%]">{pricingDetailHeading}</TableHead>
                        <TableHead className="w-[15%]">Price per unit</TableHead>
                        <TableHead className="w-[10%]">MOQ</TableHead>
                        <TableHead className="w-[14%]">Date added</TableHead>
                        <TableHead className="w-16 text-right">Edit</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredPricing.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={7}
                            className="h-24 text-center text-sm text-muted-foreground"
                          >
                            No pricing rows match these filters.
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredPricing.map((row) => (
                          <TableRow key={row.id}>
                            <TableCell>
                              <Badge variant="outline" className="rounded-md bg-background">
                                {resolvePricingCategory(row)}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-medium">
                              <span className="block truncate">{getPricingProductType(row)}</span>
                            </TableCell>
                            <TableCell className="truncate">
                              {formatPricingTableDetails(row)}
                            </TableCell>
                            <TableCell>{formatPricePerUnit(row.price, row.unit)}</TableCell>
                            <TableCell>
                              {formatQuantity(row.minimum_order_quantity, row.unit)}
                            </TableCell>
                            <TableCell>{formatDateOnly(row.date_added)}</TableCell>
                            <TableCell className="text-right">
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={row.is_mock}
                                onClick={() => {
                                  setEditingPricing(row);
                                  setPricingOpen(true);
                                }}
                                title={row.is_mock ? "Local preview rows are read-only" : "Edit"}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        <TabsContent value="orders" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Purchase history</h2>
              <p className="text-sm text-muted-foreground">
                Timeline view from purchase orders and existing supply history.
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={orderEvents.length === 0 || reorderPrevious.isPending}
              onClick={() => reorderPrevious.mutate()}
            >
              <RefreshCcw className="h-4 w-4" /> Reorder previous items
            </Button>
          </div>
          {orderEvents.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="No purchase history"
              description="Orders and supply records will appear here once recorded."
            />
          ) : (
            <div className="relative space-y-3 before:absolute before:left-2 before:top-2 before:h-[calc(100%-1rem)] before:w-px before:bg-border">
              {orderEvents.map((event) => (
                <div key={`${event.source}-${event.id}`} className="relative pl-7">
                  <span className="absolute left-[3px] top-4 h-3 w-3 rounded-full border-2 border-background bg-accent" />
                  <div className="rounded-lg border bg-card px-4 py-3 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">{formatDateOnly(event.date)}</p>
                        <p className="mt-1 text-base font-medium">{event.item}</p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="secondary" className="rounded-md">
                          {event.sourceLabel}
                        </Badge>
                        {event.status && (
                          <Badge variant="outline" className="rounded-md">
                            {event.status}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
                      {event.variant && <span>Variant: {event.variant}</span>}
                      <span>Qty: {formatQuantity(event.quantity, event.unit)}</span>
                      <span>
                        Amount: {event.amount === null ? "Not set" : INR(Number(event.amount || 0))}
                      </span>
                      {event.invoiceNumber && <span>Invoice: {event.invoiceNumber}</span>}
                    </div>
                    {event.notes && (
                      <p className="mt-2 rounded-md bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                        {event.notes}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="issues" className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Supplier issues</h2>
              <p className="text-sm text-muted-foreground">
                Track late delivery, wrong items, bad quality, and shipment damage.
              </p>
            </div>
            <Button
              size="sm"
              className="bg-accent text-accent-foreground hover:opacity-95"
              onClick={() => setIssueOpen(true)}
            >
              <Plus className="h-4 w-4" /> Add issue
            </Button>
          </div>
          {issues.length === 0 ? (
            <EmptyState
              icon={AlertTriangle}
              title="No supplier issues"
              description="Log real delivery or quality problems when they happen."
            />
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {issues.map((issue) => (
                <div key={issue.id} className="rounded-lg border bg-card p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{issue.issue_type}</h3>
                        <Badge className={severityClass(issue.severity)}>
                          {formatPriority(issue.severity)}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Logged {formatDateOnly(issue.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <span className="text-muted-foreground">
                        {issue.is_resolved ? "Resolved" : "Open"}
                      </span>
                      <Switch
                        checked={issue.is_resolved}
                        disabled={toggleIssue.isPending}
                        onCheckedChange={() => toggleIssue.mutate(issue)}
                      />
                    </div>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">
                    {issue.description || "No description added."}
                  </p>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="files" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Invoices and files</h2>
              <p className="text-sm text-muted-foreground">
                Supplier invoices, delivery proofs, and reference files.
              </p>
            </div>
            <Button
              size="sm"
              className="bg-accent text-accent-foreground hover:opacity-95"
              onClick={() => setUploadOpen(true)}
            >
              <Upload className="h-4 w-4" /> Upload file
            </Button>
          </div>
          {attachments.length === 0 ? (
            <EmptyState
              icon={Paperclip}
              title="No files uploaded"
              description="Upload real invoices or supplier documents when available."
            />
          ) : (
            <div className="space-y-3">
              {groupedAttachments.map((group) => (
                <section key={group.category} className="space-y-2">
                  <h3 className="px-1 text-xs font-semibold uppercase text-muted-foreground">
                    {group.category}
                  </h3>
                  <Card className="overflow-hidden rounded-lg border-white/80 bg-card shadow-sm">
                    <CardContent className="p-0">
                      <div className="divide-y">
                        {group.files.map((file) => (
                          <FileRow key={file.id} file={file} onDelete={setAttachmentToDelete} />
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </section>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="notes" className="space-y-3">
          <Card className="rounded-lg border-white/80 bg-card shadow-sm">
            <CardContent className="p-4">
              <div className="mb-3 flex items-center gap-2">
                <NotebookText className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-base font-semibold">Supplier notes</h2>
              </div>
              <div className="mb-4 flex gap-2">
                <Input
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" || event.shiftKey || !note.trim()) return;
                    event.preventDefault();
                    updateNotes.mutate();
                  }}
                  placeholder="Quick add note..."
                />
                <Button
                  disabled={!note.trim() || updateNotes.isPending}
                  onClick={() => updateNotes.mutate()}
                  className="bg-accent text-accent-foreground hover:opacity-95"
                >
                  Add
                </Button>
              </div>
              <div className="space-y-2">
                {noteCards.length === 0 ? (
                  <div className="rounded-lg border border-dashed bg-background px-3 py-6 text-center text-sm text-muted-foreground">
                    No notes
                  </div>
                ) : (
                  noteCards.map((entry, index) => (
                    <div
                      key={`${entry.timestamp || "legacy"}-${index}`}
                      className="rounded-lg border bg-background px-3 py-2.5"
                    >
                      <p className="text-xs font-medium text-muted-foreground">
                        {entry.timestamp ? formatDateOnly(entry.timestamp) : "Saved note"}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">
                        {entry.text}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <PricingDialog
        open={pricingOpen}
        setOpen={(value) => {
          setPricingOpen(value);
          if (!value) setEditingPricing(null);
        }}
        pricing={editingPricing}
        inventory={inventory}
        saving={savePricing.isPending}
        onSubmit={(payload) =>
          savePricing.mutate({ pricingId: editingPricing?.id ?? null, payload })
        }
      />
      <IssueDialog
        open={issueOpen}
        setOpen={setIssueOpen}
        saving={addIssue.isPending}
        onSubmit={(payload) => addIssue.mutate(payload)}
      />
      <UploadAttachmentDialog
        open={uploadOpen}
        setOpen={setUploadOpen}
        saving={uploadAttachment.isPending}
        onSubmit={(payload) => uploadAttachment.mutate(payload)}
      />
      <DeleteDealerDialog
        open={deleteOpen}
        dealerName={dealer.dealer_name}
        deleting={deleteDealer.isPending}
        onOpenChange={(value) => {
          if (!value && !deleteDealer.isPending) setDeleteOpen(false);
        }}
        onConfirm={() => deleteDealer.mutate()}
      />
      <DeleteAttachmentDialog
        file={attachmentToDelete}
        deleting={deleteAttachment.isPending}
        onOpenChange={(value) => {
          if (!value && !deleteAttachment.isPending) setAttachmentToDelete(null);
        }}
        onConfirm={() => {
          if (attachmentToDelete) deleteAttachment.mutate(attachmentToDelete);
        }}
      />
    </div>
  );
}

function DealerDetailLoading() {
  return (
    <div className="space-y-4 pb-8">
      <Skeleton className="h-8 w-28 rounded-md" />
      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <Skeleton className="h-8 w-56 rounded-md" />
            <Skeleton className="h-6 w-24 rounded-md" />
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((item) => (
              <Skeleton key={item} className="h-14 rounded-md" />
            ))}
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-6">
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <Skeleton key={item} className="h-12 rounded-lg" />
        ))}
      </div>
    </div>
  );
}

function DealerDetailError({ error, reset }: { error: Error; reset: () => void }) {
  return <DealerInlineError message={error.message} onRetry={reset} />;
}

function DealerInlineError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card className="border-dashed">
      <CardContent className="py-16 text-center">
        <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-destructive" />
        <p className="text-xl font-semibold">Could not load dealer details</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{message}</p>
        <div className="mt-4 flex justify-center gap-2">
          {onRetry && (
            <Button variant="outline" onClick={onRetry}>
              Try again
            </Button>
          )}
          <Button asChild variant="ghost">
            <Link to="/dealers">Back to Dealers</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function DeleteDealerDialog({
  open,
  dealerName,
  deleting,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  dealerName: string;
  deleting: boolean;
  onOpenChange: (value: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="rounded-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete supplier {dealerName}?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. Pricing, issues, attachments, supply history, and notes
            linked to this supplier will also be removed.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          <Button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            <Trash2 className="h-4 w-4" /> {deleting ? "Deleting..." : "Delete"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function DeleteAttachmentDialog({
  file,
  deleting,
  onOpenChange,
  onConfirm,
}: {
  file: Attachment | null;
  deleting: boolean;
  onOpenChange: (value: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={Boolean(file)} onOpenChange={onOpenChange}>
      <AlertDialogContent className="rounded-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this invoice/file permanently?</AlertDialogTitle>
          <AlertDialogDescription>
            This will permanently remove {file?.file_name || "this file"} from storage and from this
            supplier record.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          <Button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            <Trash2 className="h-4 w-4" /> {deleting ? "Deleting..." : "Delete"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function PricingDialog({
  open,
  setOpen,
  pricing,
  inventory,
  onSubmit,
  saving,
}: {
  open: boolean;
  setOpen: (value: boolean) => void;
  pricing: Pricing | null;
  inventory: InventoryItem[];
  onSubmit: (payload: PricingPayload) => void;
  saving: boolean;
}) {
  const [selectedCategory, setSelectedCategory] = useState<PricingCategory>("Thimble");
  const [selectedInventoryId, setSelectedInventoryId] = useState("");
  const [selectedProductType, setSelectedProductType] = useState("");
  const [selectedColor, setSelectedColor] = useState("__any");
  const [selectedMaterial, setSelectedMaterial] = useState("__any");
  const [selectedDiameter, setSelectedDiameter] = useState("__any");
  const [selectedFinish, setSelectedFinish] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedSizeId, setSelectedSizeId] = useState("");
  const [selectedSizeOd, setSelectedSizeOd] = useState("");
  const [selectedThickness, setSelectedThickness] = useState(NONE_OPTION_VALUE);
  const [selectedHookType, setSelectedHookType] = useState(NONE_OPTION_VALUE);
  const [selectedSurfaceType, setSelectedSurfaceType] = useState("");
  const [price, setPrice] = useState("");
  const [unit, setUnit] = useState("");
  const [moq, setMoq] = useState("");
  const [dateAdded, setDateAdded] = useState(today());
  const [notes, setNotes] = useState("");
  const isRopePricing = selectedCategory === "Rope";

  const selectedInventory = useMemo(
    () => inventory.find((item) => item.id === selectedInventoryId) ?? null,
    [inventory, selectedInventoryId],
  );

  const selectedVariant = useMemo(
    () =>
      findVariantByColorMaterial(
        selectedInventory,
        selectedColor === "__any" ? null : selectedColor,
        selectedMaterial === "__any" ? null : selectedMaterial,
        selectedDiameter === "__any" ? null : selectedDiameter,
      ),
    [selectedColor, selectedDiameter, selectedInventory, selectedMaterial],
  );

  const productOptions = useMemo(
    () =>
      inventory.map((item) => ({
        value: item.id,
        label: item.product_type,
        description: [item.category, item.sku].filter(Boolean).join(" • "),
      })),
    [inventory],
  );

  const colorOptions = useMemo(() => {
    if (!isRopePricing) {
      return toComboboxOptions(PRICING_CATEGORY_CONFIGS[selectedCategory].colors, selectedColor);
    }

    return buildPricingDropdownOptions({
      anyDescription: "No color filter",
      anyLabel: "Any color",
      currentValue: selectedColor,
      presets: PRICING_COLOR_OPTIONS,
    });
  }, [isRopePricing, selectedCategory, selectedColor]);

  const materialOptions = useMemo(() => {
    if (!isRopePricing) {
      return toComboboxOptions(
        PRICING_CATEGORY_CONFIGS[selectedCategory].materials,
        selectedMaterial,
      );
    }

    return buildPricingDropdownOptions({
      anyDescription: "No material filter",
      anyLabel: "Any material",
      currentValue: selectedMaterial,
      presets: PRICING_MATERIAL_OPTIONS,
    });
  }, [isRopePricing, selectedCategory, selectedMaterial]);

  const diameterOptions = useMemo(() => {
    return buildPricingDropdownOptions({
      anyDescription: "No diameter filter",
      anyLabel: "Any diameter",
      currentValue: selectedDiameter,
      presets: PRICING_DIAMETER_OPTIONS,
    });
  }, [selectedDiameter]);

  const unitOptions = useMemo(
    () =>
      selectedCategory === "Rope"
        ? buildUnitOptions(selectedInventory, selectedVariant, pricing?.unit ?? null)
        : buildAccessoryUnitOptions(selectedCategory, unit),
    [pricing?.unit, selectedCategory, selectedInventory, selectedVariant, unit],
  );

  useEffect(() => {
    if (!open) return;
    const category = pricing ? resolvePricingCategory(pricing) : "Thimble";
    setSelectedCategory(category);
    setSelectedProductType("");
    setSelectedFinish("");
    setSelectedSize("");
    setSelectedSizeId("");
    setSelectedSizeOd("");
    setSelectedThickness(NONE_OPTION_VALUE);
    setSelectedHookType(NONE_OPTION_VALUE);
    setSelectedSurfaceType("");

    if (category !== "Rope") {
      const parts = pricing ? getPricingDisplayParts(pricing) : null;
      if (category === "Keyrings") {
        const config = PRICING_CATEGORY_CONFIGS["Keyrings"];
        const sizes = extractKeyringSizes(pricing);
        setSelectedInventoryId("");
        setSelectedProductType(pricing ? getPricingProductType(pricing) : config.productTypes[0]);
        setSelectedColor(cleanVariantValue(pricing?.color) || parts?.color || config.colors[0]);
        setSelectedMaterial(
          cleanVariantValue(pricing?.material) || parts?.material || config.materials[0],
        );
        setSelectedFinish(
          cleanVariantValue(pricing?.finish) || parts?.finish || config.finishes[0],
        );
        setSelectedSizeId(sizes.sizeId || config.idSizes[0]);
        setSelectedSizeOd(sizes.sizeOd || config.odSizes[0]);
        setSelectedThickness(cleanVariantValue(pricing?.thickness) || NONE_OPTION_VALUE);
        setPrice(pricing ? String(pricing.price) : "");
        setUnit(normalizeUnit(pricing?.unit) || config.units[0]);
        setMoq(pricing?.minimum_order_quantity ? String(pricing.minimum_order_quantity) : "");
        setDateAdded(pricing?.date_added ?? today());
        setNotes(pricing?.notes ?? "");
        return;
      }

      if (category === "Thimble") {
        const config = PRICING_CATEGORY_CONFIGS.Thimble;
        setSelectedInventoryId("");
        setSelectedProductType(pricing ? getPricingProductType(pricing) : config.productTypes[0]);
        setSelectedColor(cleanVariantValue(pricing?.color) || parts?.color || config.colors[0]);
        setSelectedMaterial(
          cleanVariantValue(pricing?.material) || parts?.material || config.materials[0],
        );
        setSelectedFinish(
          cleanVariantValue(pricing?.finish) || parts?.finish || config.finishes[0],
        );
        setSelectedSize(cleanVariantValue(pricing?.size) || parts?.size || config.sizes[0]);
        setSelectedSurfaceType(
          cleanVariantValue(pricing?.surface_type) || parts?.surfaceType || config.surfaceTypes[0],
        );
        setSelectedThickness(cleanVariantValue(pricing?.thickness) || "N/A");
        setPrice(pricing ? String(pricing.price) : "");
        setUnit(normalizeUnit(pricing?.unit) || config.units[0]);
        setMoq(pricing?.minimum_order_quantity ? String(pricing.minimum_order_quantity) : "");
        setDateAdded(pricing?.date_added ?? today());
        setNotes(pricing?.notes ?? "");
        return;
      }

      const config = PRICING_CATEGORY_CONFIGS["Snap Hook"];
      setSelectedInventoryId("");
      setSelectedProductType(pricing ? getPricingProductType(pricing) : config.productTypes[0]);
      setSelectedColor(cleanVariantValue(pricing?.color) || parts?.color || config.colors[0]);
      setSelectedMaterial(
        cleanVariantValue(pricing?.material) || parts?.material || config.materials[0],
      );
      setSelectedFinish(cleanVariantValue(pricing?.finish) || parts?.finish || config.finishes[0]);
      setSelectedSize(cleanVariantValue(pricing?.size) || parts?.size || config.sizes[0]);
      setSelectedHookType(
        cleanVariantValue(pricing?.hook_type) || parts?.hookType || NONE_OPTION_VALUE,
      );
      setPrice(pricing ? String(pricing.price) : "");
      setUnit(normalizeUnit(pricing?.unit) || config.units[0]);
      setMoq(pricing?.minimum_order_quantity ? String(pricing.minimum_order_quantity) : "");
      setDateAdded(pricing?.date_added ?? today());
      setNotes(pricing?.notes ?? "");
      return;
    }

    const matchedInventory =
      inventory.find((item) => item.id === pricing?.inventory_id) ??
      inventory.find(
        (item) =>
          normalizeText(item.product_type) === normalizeText(pricing?.item) ||
          normalizeText(item.category) === normalizeText(pricing?.item),
      ) ??
      null;
    const matchedVariant =
      matchedInventory?.inventory_variants.find((item) => item.id === pricing?.variant_id) ??
      findVariantByPricingLabel(matchedInventory ?? null, pricing?.variant ?? null) ??
      null;
    const pricingParts = parseVariantLabel(pricing?.variant ?? null);

    setSelectedInventoryId(matchedInventory?.id ?? "");
    setSelectedColor(cleanVariantValue(matchedVariant?.color) || pricingParts.color || "__any");
    setSelectedMaterial(
      cleanVariantValue(matchedVariant?.material) || pricingParts.material || "__any",
    );
    setSelectedDiameter(
      getAllowedPricingDiameter(
        cleanVariantValue(pricing?.diameter) ||
          cleanVariantValue(matchedVariant?.size) ||
          pricingParts.diameter,
      ) ?? "__any",
    );
    setPrice(pricing ? String(pricing.price) : "");
    setUnit(
      normalizeUnit(pricing?.unit) ||
        normalizeUnit(matchedVariant?.unit) ||
        normalizeUnit(matchedInventory?.unit) ||
        "",
    );
    setMoq(pricing?.minimum_order_quantity ? String(pricing.minimum_order_quantity) : "");
    setDateAdded(pricing?.date_added ?? today());
    setNotes(pricing?.notes ?? "");
  }, [inventory, open, pricing]);

  const selectCategory = (value: string) => {
    if (!isPricingCategory(value)) return;
    setSelectedCategory(value);
    if (value === "Rope") {
      setSelectedInventoryId("");
      setSelectedProductType("");
      setSelectedColor("__any");
      setSelectedMaterial("__any");
      setSelectedDiameter("__any");
      setSelectedFinish("");
      setSelectedSize("");
      setSelectedSizeId("");
      setSelectedSizeOd("");
      setSelectedThickness(NONE_OPTION_VALUE);
      setSelectedHookType(NONE_OPTION_VALUE);
      setSelectedSurfaceType("");
      setUnit("");
      return;
    }

    setSelectedInventoryId("");
    setSelectedDiameter("__any");
    setSelectedThickness(NONE_OPTION_VALUE);
    setSelectedHookType(NONE_OPTION_VALUE);
    setSelectedSurfaceType("");

    if (value === "Keyrings") {
      const config = PRICING_CATEGORY_CONFIGS["Keyrings"];
      setSelectedProductType(config.productTypes[0]);
      setSelectedColor(config.colors[0]);
      setSelectedMaterial(config.materials[0]);
      setSelectedFinish(config.finishes[0]);
      setSelectedSize("");
      setSelectedSizeId(config.idSizes[0]);
      setSelectedSizeOd(config.odSizes[0]);
      setUnit(config.units[0]);
      return;
    }

    if (value === "Thimble") {
      const config = PRICING_CATEGORY_CONFIGS.Thimble;
      setSelectedProductType(config.productTypes[0]);
      setSelectedColor(config.colors[0]);
      setSelectedMaterial(config.materials[0]);
      setSelectedFinish(config.finishes[0]);
      setSelectedSize(config.sizes[0]);
      setSelectedSizeId("");
      setSelectedSizeOd("");
      setSelectedSurfaceType(config.surfaceTypes[0]);
      setSelectedThickness("N/A");
      setUnit(config.units[0]);
      return;
    }

    const config = PRICING_CATEGORY_CONFIGS["Snap Hook"];
    setSelectedProductType(config.productTypes[0]);
    setSelectedColor(config.colors[0]);
    setSelectedMaterial(config.materials[0]);
    setSelectedFinish(config.finishes[0]);
    setSelectedSize(config.sizes[0]);
    setSelectedSizeId("");
    setSelectedSizeOd("");
    setUnit(config.units[0]);
  };

  const selectProduct = (value: string) => {
    const nextInventory = inventory.find((item) => item.id === value) ?? null;
    setSelectedInventoryId(value);
    setSelectedColor("__any");
    setSelectedMaterial("__any");
    setSelectedDiameter("__any");
    setUnit(
      normalizeUnit(nextInventory?.unit) || buildUnitOptions(nextInventory, null, null)[0] || "",
    );
  };

  const selectColor = (value: string) => {
    setSelectedColor(value);
    const nextVariant = findVariantByColorMaterial(
      selectedInventory,
      value === "__any" ? null : value,
      selectedMaterial === "__any" ? null : selectedMaterial,
      selectedDiameter === "__any" ? null : selectedDiameter,
    );
    if (nextVariant?.unit) setUnit(normalizeUnit(nextVariant.unit));
  };

  const selectMaterial = (value: string) => {
    setSelectedMaterial(value);
    const nextVariant = findVariantByColorMaterial(
      selectedInventory,
      selectedColor === "__any" ? null : selectedColor,
      value === "__any" ? null : value,
      selectedDiameter === "__any" ? null : selectedDiameter,
    );
    if (nextVariant?.unit) setUnit(normalizeUnit(nextVariant.unit));
  };

  const selectDiameter = (value: string) => {
    setSelectedDiameter(value);
    const nextVariant = findVariantByColorMaterial(
      selectedInventory,
      selectedColor === "__any" ? null : selectedColor,
      selectedMaterial === "__any" ? null : selectedMaterial,
      value === "__any" ? null : value,
    );
    if (nextVariant?.unit) setUnit(normalizeUnit(nextVariant.unit));
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!unit.trim()) return toast.error("Unit is required");
    const parsedPrice = Number(price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) return toast.error("Add a valid price");

    if (selectedCategory === "Rope") {
      if (!selectedInventory) return toast.error("Select an inventory item");

      const color = selectedColor === "__any" ? null : selectedColor;
      const material = selectedMaterial === "__any" ? null : selectedMaterial;
      const diameter = selectedDiameter === "__any" ? null : selectedDiameter;
      onSubmit({
        category: "Rope",
        product_type: selectedInventory.product_type,
        inventory_id: selectedInventory.id,
        variant_id: selectedVariant?.id ?? null,
        item: selectedInventory.product_type,
        variant: formatVariantSelection(color, material, diameter),
        color,
        material,
        finish: null,
        size: null,
        size_id: null,
        size_od: null,
        diameter,
        thickness: null,
        hook_type: null,
        surface_type: null,
        price: parsedPrice,
        unit: unit.trim(),
        minimum_order_quantity: toNullableNumber(moq),
        date_added: dateAdded,
        notes: notes.trim() || null,
      });
      return;
    }

    if (!selectedProductType.trim()) return toast.error("Product type is required");

    if (selectedCategory === "Keyrings") {
      const size = formatKeyringSize(selectedSizeId, selectedSizeOd);
      if (!size) return toast.error("Select a keyring size");
      onSubmit({
        category: "Keyrings",
        product_type: selectedProductType,
        inventory_id: null,
        variant_id: null,
        item: selectedProductType,
        variant: formatAccessoryVariant({
          category: "Keyrings",
          color: selectedColor,
          material: selectedMaterial,
          finish: selectedFinish,
          size,
          thickness: selectedThickness === NONE_OPTION_VALUE ? null : selectedThickness,
        }),
        color: selectedColor,
        material: selectedMaterial,
        finish: selectedFinish,
        size,
        size_id: selectedSizeId,
        size_od: selectedSizeOd,
        diameter: null,
        thickness: selectedThickness === NONE_OPTION_VALUE ? null : selectedThickness,
        hook_type: null,
        surface_type: null,
        price: parsedPrice,
        unit: unit.trim(),
        minimum_order_quantity: toNullableNumber(moq),
        date_added: dateAdded,
        notes: notes.trim() || null,
      });
      return;
    }

    if (selectedCategory === "Thimble") {
      const ropeSize = cleanVariantValue(selectedSize);
      if (!ropeSize) return toast.error("Compatible rope size is required");
      const thickness = cleanVariantValue(selectedThickness) || "N/A";
      onSubmit({
        category: "Thimble",
        product_type: selectedProductType,
        inventory_id: null,
        variant_id: null,
        item: selectedProductType,
        variant: formatAccessoryVariant({
          category: "Thimble",
          color: selectedColor,
          material: selectedMaterial,
          finish: selectedFinish,
          size: ropeSize,
          surfaceType: selectedSurfaceType,
          thickness,
        }),
        color: selectedColor,
        material: selectedMaterial,
        finish: selectedFinish,
        size: ropeSize,
        size_id: null,
        size_od: null,
        diameter: null,
        thickness,
        hook_type: null,
        surface_type: selectedSurfaceType,
        price: parsedPrice,
        unit: unit.trim(),
        minimum_order_quantity: toNullableNumber(moq),
        date_added: dateAdded,
        notes: notes.trim() || null,
      });
      return;
    }

    if (!selectedSize.trim()) return toast.error("Select a snap hook size");
    onSubmit({
      category: "Snap Hook",
      product_type: selectedProductType,
      inventory_id: null,
      variant_id: null,
      item: selectedProductType,
      variant: formatAccessoryVariant({
        category: "Snap Hook",
        color: selectedColor,
        material: selectedMaterial,
        finish: selectedFinish,
        size: selectedSize,
        hookType: selectedHookType === NONE_OPTION_VALUE ? null : selectedHookType,
      }),
      color: selectedColor,
      material: selectedMaterial,
      finish: selectedFinish,
      size: selectedSize,
      size_id: null,
      size_od: null,
      diameter: null,
      thickness: null,
      hook_type: selectedHookType === NONE_OPTION_VALUE ? null : selectedHookType,
      surface_type: null,
      price: parsedPrice,
      unit: unit.trim(),
      minimum_order_quantity: toNullableNumber(moq),
      date_added: dateAdded,
      notes: notes.trim() || null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-3xl rounded-lg">
        <DialogHeader>
          <DialogTitle>{pricing ? "Edit pricing" : "Add pricing"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category">
              <Select value={selectedCategory} onValueChange={selectCategory}>
                <SelectTrigger className="h-10 rounded-lg bg-background">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent className="rounded-lg">
                  {PRICING_CATEGORY_OPTIONS.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            {isRopePricing ? (
              <>
                <Field label="Item">
                  <Combobox
                    value={selectedInventoryId}
                    options={productOptions}
                    placeholder={inventory.length ? "Select product" : "No inventory products"}
                    searchPlaceholder="Search products..."
                    emptyText="No inventory product found."
                    onChange={selectProduct}
                  />
                </Field>
                <Field label="Color">
                  <Combobox
                    value={selectedColor}
                    options={colorOptions}
                    placeholder={selectedInventory ? "Select color" : "Select product first"}
                    searchPlaceholder="Search colors..."
                    emptyText="No colors found."
                    disabled={!selectedInventory}
                    onChange={selectColor}
                  />
                </Field>
                <Field label="Material">
                  <Combobox
                    value={selectedMaterial}
                    options={materialOptions}
                    placeholder={selectedInventory ? "Select material" : "Select product first"}
                    searchPlaceholder="Search materials..."
                    emptyText="No materials found."
                    disabled={!selectedInventory}
                    onChange={selectMaterial}
                  />
                </Field>
                <Field label="Diameter">
                  <Combobox
                    value={selectedDiameter}
                    options={diameterOptions}
                    placeholder={selectedInventory ? "Select diameter" : "Select product first"}
                    searchPlaceholder="Search diameters..."
                    emptyText="No diameters found."
                    disabled={!selectedInventory}
                    onChange={selectDiameter}
                  />
                </Field>
              </>
            ) : selectedCategory === "Keyrings" ? (
              <>
                <Field label="Product Type">
                  <Combobox
                    value={selectedProductType}
                    options={toComboboxOptions(PRICING_CATEGORY_CONFIGS["Keyrings"].productTypes)}
                    placeholder="Select product type"
                    searchPlaceholder="Search keyrings..."
                    emptyText="No keyring type found."
                    onChange={setSelectedProductType}
                  />
                </Field>
                <Field label="ID Size">
                  <Combobox
                    value={selectedSizeId}
                    options={toComboboxOptions(PRICING_CATEGORY_CONFIGS["Keyrings"].idSizes)}
                    placeholder="Select ID size"
                    searchPlaceholder="Search ID sizes..."
                    emptyText="No ID size found."
                    onChange={setSelectedSizeId}
                  />
                </Field>
                <Field label="OD Size">
                  <Combobox
                    value={selectedSizeOd}
                    options={toComboboxOptions(PRICING_CATEGORY_CONFIGS["Keyrings"].odSizes)}
                    placeholder="Select OD size"
                    searchPlaceholder="Search OD sizes..."
                    emptyText="No OD size found."
                    onChange={setSelectedSizeOd}
                  />
                </Field>
                <Field label="Material">
                  <Combobox
                    value={selectedMaterial}
                    options={materialOptions}
                    placeholder="Select material"
                    searchPlaceholder="Search materials..."
                    emptyText="No material found."
                    onChange={setSelectedMaterial}
                  />
                </Field>
                <Field label="Coating / Finish">
                  <Combobox
                    value={selectedFinish}
                    options={toComboboxOptions(PRICING_CATEGORY_CONFIGS["Keyrings"].finishes)}
                    placeholder="Select finish"
                    searchPlaceholder="Search finishes..."
                    emptyText="No finish found."
                    onChange={setSelectedFinish}
                  />
                </Field>
                <Field label="Color">
                  <Combobox
                    value={selectedColor}
                    options={colorOptions}
                    placeholder="Select color"
                    searchPlaceholder="Search colors..."
                    emptyText="No color found."
                    onChange={setSelectedColor}
                  />
                </Field>
                <Field label="Thickness / Wire Diameter">
                  <Combobox
                    value={selectedThickness}
                    options={buildOptionalComboboxOptions(
                      "No thickness",
                      PRICING_CATEGORY_CONFIGS["Keyrings"].thicknesses,
                      selectedThickness,
                    )}
                    placeholder="Optional"
                    searchPlaceholder="Search thickness..."
                    emptyText="No thickness found."
                    onChange={setSelectedThickness}
                  />
                </Field>
              </>
            ) : selectedCategory === "Thimble" ? (
              <>
                <Field label="Product Type">
                  <Combobox
                    value={selectedProductType}
                    options={toComboboxOptions(PRICING_CATEGORY_CONFIGS.Thimble.productTypes)}
                    placeholder="Select product type"
                    searchPlaceholder="Search thimbles..."
                    emptyText="No thimble type found."
                    onChange={setSelectedProductType}
                  />
                </Field>
                <Field label="Compatible Rope Size">
                  <Input
                    value={selectedSize}
                    onChange={(event) => setSelectedSize(event.target.value)}
                    placeholder="Example: 5mm Rope"
                    list="thimble-rope-size-options"
                    className="h-10 rounded-lg bg-background"
                  />
                  <datalist id="thimble-rope-size-options">
                    {PRICING_CATEGORY_CONFIGS.Thimble.sizes.map((size) => (
                      <option key={size} value={size} />
                    ))}
                  </datalist>
                </Field>
                <Field label="Material">
                  <Combobox
                    value={selectedMaterial}
                    options={materialOptions}
                    placeholder="Select material"
                    searchPlaceholder="Search materials..."
                    emptyText="No material found."
                    onChange={setSelectedMaterial}
                  />
                </Field>
                <Field label="Coating / Finish">
                  <Combobox
                    value={selectedFinish}
                    options={toComboboxOptions(PRICING_CATEGORY_CONFIGS.Thimble.finishes)}
                    placeholder="Select finish"
                    searchPlaceholder="Search finishes..."
                    emptyText="No finish found."
                    onChange={setSelectedFinish}
                  />
                </Field>
                <Field label="Color">
                  <Combobox
                    value={selectedColor}
                    options={colorOptions}
                    placeholder="Select color"
                    searchPlaceholder="Search colors..."
                    emptyText="No color found."
                    onChange={setSelectedColor}
                  />
                </Field>
                <Field label="Surface Type">
                  <Combobox
                    value={selectedSurfaceType}
                    options={toComboboxOptions(PRICING_CATEGORY_CONFIGS.Thimble.surfaceTypes)}
                    placeholder="Select surface"
                    searchPlaceholder="Search surface types..."
                    emptyText="No surface type found."
                    onChange={setSelectedSurfaceType}
                  />
                </Field>
                <Field label="Thickness / Wire Diameter">
                  <Input
                    value={selectedThickness}
                    onChange={(event) => setSelectedThickness(event.target.value)}
                    placeholder="N/A"
                    className="h-10 rounded-lg bg-background"
                  />
                </Field>
              </>
            ) : (
              <>
                <Field label="Product Type">
                  <Combobox
                    value={selectedProductType}
                    options={toComboboxOptions(PRICING_CATEGORY_CONFIGS["Snap Hook"].productTypes)}
                    placeholder="Select product type"
                    searchPlaceholder="Search snap hooks..."
                    emptyText="No snap hook type found."
                    onChange={setSelectedProductType}
                  />
                </Field>
                <Field label="Size">
                  <Combobox
                    value={selectedSize}
                    options={toComboboxOptions(PRICING_CATEGORY_CONFIGS["Snap Hook"].sizes)}
                    placeholder="Select size"
                    searchPlaceholder="Search sizes..."
                    emptyText="No size found."
                    onChange={setSelectedSize}
                  />
                </Field>
                <Field label="Color">
                  <Combobox
                    value={selectedColor}
                    options={colorOptions}
                    placeholder="Select color"
                    searchPlaceholder="Search colors..."
                    emptyText="No color found."
                    onChange={setSelectedColor}
                  />
                </Field>
                <Field label="Material">
                  <Combobox
                    value={selectedMaterial}
                    options={materialOptions}
                    placeholder="Select material"
                    searchPlaceholder="Search materials..."
                    emptyText="No material found."
                    onChange={setSelectedMaterial}
                  />
                </Field>
                <Field label="Coating / Finish">
                  <Combobox
                    value={selectedFinish}
                    options={toComboboxOptions(PRICING_CATEGORY_CONFIGS["Snap Hook"].finishes)}
                    placeholder="Select finish"
                    searchPlaceholder="Search finishes..."
                    emptyText="No finish found."
                    onChange={setSelectedFinish}
                  />
                </Field>
                <Field label="Hook Type">
                  <Combobox
                    value={selectedHookType}
                    options={buildOptionalComboboxOptions(
                      "No hook type",
                      PRICING_CATEGORY_CONFIGS["Snap Hook"].hookTypes,
                      selectedHookType,
                    )}
                    placeholder="Optional"
                    searchPlaceholder="Search hook types..."
                    emptyText="No hook type found."
                    onChange={setSelectedHookType}
                  />
                </Field>
              </>
            )}
            <Field label="Price per unit">
              <Input
                inputMode="decimal"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                placeholder="12"
                className="h-10 rounded-lg bg-background"
              />
            </Field>
            <Field label="Unit">
              <Combobox
                value={unit}
                options={unitOptions.map((item) => ({ value: item, label: item }))}
                placeholder="Select unit"
                searchPlaceholder="Search units..."
                emptyText="No unit found."
                onChange={setUnit}
              />
            </Field>
            <Field label="Minimum order quantity">
              <Input
                inputMode="decimal"
                value={moq}
                onChange={(event) => setMoq(event.target.value)}
                placeholder="Optional"
                className="h-10 rounded-lg bg-background"
              />
            </Field>
            <Field label="Date added">
              <Input
                type="date"
                value={dateAdded}
                onChange={(event) => setDateAdded(event.target.value)}
                className="h-10 rounded-lg bg-background"
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Notes">
                <Textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={3}
                  placeholder="Optional pricing note"
                  className="rounded-lg bg-background"
                />
              </Field>
            </div>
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
              {saving ? "Saving..." : "Save pricing"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function IssueDialog({
  open,
  setOpen,
  onSubmit,
  saving,
}: {
  open: boolean;
  setOpen: (value: boolean) => void;
  onSubmit: (payload: IssuePayload) => void;
  saving: boolean;
}) {
  const [issueType, setIssueType] = useState("Late delivery");
  const [description, setDescription] = useState("");
  const [severity, setSeverity] = useState("medium");
  const [resolved, setResolved] = useState(false);

  useEffect(() => {
    if (!open) return;
    setIssueType("Late delivery");
    setDescription("");
    setSeverity("medium");
    setResolved(false);
  }, [open]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    onSubmit({
      issue_type: issueType,
      description: description.trim() || null,
      severity,
      is_resolved: resolved,
      resolved_at: resolved ? new Date().toISOString() : null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-xl rounded-lg">
        <DialogHeader>
          <DialogTitle>Add supplier issue</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Issue type">
              <Select value={issueType} onValueChange={setIssueType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ISSUE_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Severity">
              <Select value={severity} onValueChange={setSeverity}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SEVERITIES.map((level) => (
                    <SelectItem key={level} value={level}>
                      {formatPriority(level)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field label="Description">
            <Textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={4}
            />
          </Field>
          <div className="flex items-center justify-between rounded-lg border bg-background px-3 py-2">
            <Label className="text-sm font-medium">Resolved</Label>
            <Switch checked={resolved} onCheckedChange={setResolved} />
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
              {saving ? "Saving..." : "Save issue"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function UploadAttachmentDialog({
  open,
  setOpen,
  onSubmit,
  saving,
}: {
  open: boolean;
  setOpen: (value: boolean) => void;
  onSubmit: (payload: AttachmentUpload) => void;
  saving: boolean;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState<FileCategory>("Other");
  const [inputKey, setInputKey] = useState(0);

  useEffect(() => {
    if (!open) return;
    setFile(null);
    setCategory("Other");
    setInputKey((value) => value + 1);
  }, [open]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!file) return toast.error("Choose a file to upload");
    onSubmit({ file, category });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-xl rounded-lg">
        <DialogHeader>
          <DialogTitle>Upload supplier file</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field label="File category">
            <Select
              value={category}
              onValueChange={(value) => setCategory(normalizeFileCategory(value))}
            >
              <SelectTrigger className="h-10 rounded-lg bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-lg">
                {FILE_CATEGORY_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="File">
            <Input
              key={inputKey}
              type="file"
              accept="image/*,application/pdf"
              className="h-10 rounded-lg bg-background"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!file || saving}
              className="bg-accent text-accent-foreground hover:opacity-95"
            >
              {saving ? "Uploading..." : "Upload file"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <span className="min-w-0">
      <span className="text-muted-foreground">{label}</span>{" "}
      <span className="font-medium text-foreground">{value}</span>
    </span>
  );
}

function DashboardPanel({
  icon: Icon,
  title,
  action,
  children,
}: {
  icon: LucideIcon;
  title: string;
  action?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-lg border bg-card shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
          <h2 className="truncate text-sm font-semibold">{title}</h2>
        </div>
        {action && <span className="shrink-0 text-xs font-medium text-accent">{action}</span>}
      </div>
      <div className="p-2.5">{children}</div>
    </section>
  );
}

function CompactEmpty({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
}) {
  return (
    <div className="rounded-lg border border-dashed bg-background px-4 py-8 text-center">
      <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="h-5 w-5" />
      </div>
      <p className="text-sm font-semibold">{title}</p>
      {description && (
        <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

function RecentOrderRow({ event }: { event: OrderEvent }) {
  return (
    <div className="grid gap-2 px-1 py-3 text-sm sm:grid-cols-[1fr_120px_96px_92px] sm:items-center">
      <div className="min-w-0">
        <p className="truncate font-medium">{event.item}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {event.invoiceNumber ? `Invoice ${event.invoiceNumber}` : event.sourceLabel}
        </p>
      </div>
      <span className="text-xs text-muted-foreground sm:text-sm">{formatDateOnly(event.date)}</span>
      <Badge variant="secondary" className="w-fit rounded-md">
        {event.status || "Recorded"}
      </Badge>
      <span className="font-medium sm:text-right">
        {event.amount === null ? INR(0) : INR(Number(event.amount || 0))}
      </span>
    </div>
  );
}

function ActivityRow({
  icon: Icon,
  title,
  description,
  date,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  date: string;
}) {
  return (
    <div className="flex gap-3 rounded-lg px-1 py-2">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="text-sm font-semibold">{title}</p>
          <span className="text-xs text-muted-foreground">{date}</span>
        </div>
        <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

function CatalogFileRow({ file }: { file: Attachment }) {
  const storagePath = getAttachmentStoragePath(file);
  const fileUrl = getAttachmentPublicUrl(file);
  const [downloading, setDownloading] = useState(false);

  const downloadFile = async () => {
    setDownloading(true);
    logDealerFileOperation("download", storagePath, file);
    try {
      await downloadDealerAttachment(file, fileUrl);
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "Download failed"));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="grid gap-2 px-1 py-3 text-sm sm:grid-cols-[1fr_118px_40px] sm:items-center">
      <div className="min-w-0">
        <p className="truncate font-medium">{file.file_name || "Catalog file"}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Uploaded {formatDateOnly(file.created_at)}
        </p>
      </div>
      <Badge variant="secondary" className="w-fit rounded-md">
        {getAttachmentFileTypeLabel(file)}
      </Badge>
      <Button
        type="button"
        size="icon"
        variant="outline"
        className="h-8 w-8 rounded-md bg-card"
        aria-label={`Download ${file.file_name || "catalog file"}`}
        disabled={downloading}
        onClick={() => void downloadFile()}
      >
        <Download className="h-4 w-4" />
      </Button>
    </div>
  );
}

function FileRow({ file, onDelete }: { file: Attachment; onDelete: (file: Attachment) => void }) {
  const storagePath = getAttachmentStoragePath(file);
  const fileUrl = getAttachmentPublicUrl(file);
  const [downloading, setDownloading] = useState(false);
  const logFileOpen = (action: "open" | "download") => {
    logDealerFileOperation(action, storagePath, file);
  };
  const downloadFile = async () => {
    setDownloading(true);
    logFileOpen("download");
    try {
      await downloadDealerAttachment(file, fileUrl);
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "Download failed"));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="flex items-center gap-3 px-1 py-3 text-sm">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <FileText className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{file.file_name || "Attachment"}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          Uploaded on {formatDateOnly(file.created_at)} - Size not tracked
        </p>
      </div>
      <Badge variant="secondary" className="hidden rounded-md sm:inline-flex">
        {getAttachmentFileTypeLabel(file)}
      </Badge>
      <Button
        type="button"
        size="icon"
        variant="outline"
        className="h-8 w-8 rounded-md bg-card"
        aria-label="Download file"
        disabled={downloading}
        onClick={() => void downloadFile()}
      >
        <Download className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="h-8 w-8 rounded-md text-destructive hover:bg-destructive/10 hover:text-destructive"
        aria-label={`Delete ${file.file_name || "file"}`}
        onClick={() => onDelete(file)}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" className="h-8 w-8 rounded-md" aria-label="File menu">
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="rounded-lg">
          <DropdownMenuItem asChild>
            <a href={fileUrl} target="_blank" rel="noreferrer" onClick={() => logFileOpen("open")}>
              <FileText className="h-4 w-4" /> Open
            </a>
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={downloading}
            onSelect={() => {
              void downloadFile();
            }}
          >
            <Download className="h-4 w-4" /> Download
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-destructive focus:bg-destructive/10 focus:text-destructive"
            onClick={() => onDelete(file)}
          >
            <Trash2 className="h-4 w-4" /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function buildAttachmentFileTypeMetadata(file: File, category: FileCategory) {
  return JSON.stringify({
    mimeType: file.type || "application/octet-stream",
    category,
  });
}

function groupAttachmentsByCategory(attachments: Attachment[]) {
  return FILE_CATEGORY_OPTIONS.map((category) => ({
    category,
    files: attachments.filter((file) => getAttachmentCategory(file) === category),
  })).filter((group) => group.files.length > 0);
}

function getAttachmentCategory(file: Attachment): FileCategory {
  return parseAttachmentFileType(file.file_type).category;
}

function getAttachmentFileTypeLabel(file: Attachment) {
  return parseAttachmentFileType(file.file_type).mimeType || "file";
}

function parseAttachmentFileType(value: string | null | undefined): {
  mimeType: string;
  category: FileCategory;
} {
  const raw = value?.trim();
  if (!raw) return { mimeType: "file", category: "Other" };

  try {
    const parsed = JSON.parse(raw) as
      | {
          mimeType?: unknown;
          type?: unknown;
          category?: unknown;
        }
      | string;
    if (typeof parsed === "string") {
      return { mimeType: parsed || "file", category: "Other" };
    }
    if (parsed && typeof parsed === "object") {
      const mimeType =
        typeof parsed.mimeType === "string"
          ? parsed.mimeType
          : typeof parsed.type === "string"
            ? parsed.type
            : "file";

      return {
        mimeType: mimeType || "file",
        category: normalizeFileCategory(
          typeof parsed.category === "string" ? parsed.category : undefined,
        ),
      };
    }
  } catch {
    return { mimeType: raw, category: extractCategoryFromLegacyType(raw) };
  }

  return { mimeType: raw, category: "Other" };
}

function extractCategoryFromLegacyType(value: string): FileCategory {
  const normalized = value.toLowerCase();
  const matched = FILE_CATEGORY_OPTIONS.find((category) =>
    normalized.includes(`category=${category.toLowerCase()}`),
  );
  return matched ?? "Other";
}

function normalizeFileCategory(value: string | null | undefined): FileCategory {
  return FILE_CATEGORY_OPTIONS.find((category) => category === value) ?? "Other";
}

function getAttachmentPublicUrl(file: Attachment) {
  const storagePath = getAttachmentStoragePath(file);
  if (!storagePath) return file.file_url;
  logDealerFileOperation("getPublicUrl", storagePath, file);
  return supabase.storage.from(DEALER_BUCKET).getPublicUrl(storagePath).data.publicUrl;
}

async function downloadDealerAttachment(file: Attachment, fallbackUrl: string) {
  const storagePath = getAttachmentStoragePath(file);
  let blob: Blob | null = null;
  let storageError: Error | null = null;

  if (storagePath) {
    const { data, error } = await supabase.storage.from(DEALER_BUCKET).download(storagePath);
    if (error) {
      storageError = new Error(error.message || "Could not download file from storage");
    } else {
      blob = data;
    }
  }

  if (!blob && fallbackUrl) {
    const response = await fetch(fallbackUrl);
    if (!response.ok) {
      throw storageError ?? new Error("Could not download file");
    }
    blob = await response.blob();
  }

  if (!blob) throw storageError ?? new Error("Could not download file");

  triggerBrowserDownload(blob, getAttachmentDownloadName(file, storagePath, fallbackUrl));
}

function triggerBrowserDownload(blob: Blob, fileName: string) {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

function getAttachmentDownloadName(
  file: Attachment,
  storagePath: string | null,
  fallbackUrl: string,
) {
  const directName = file.file_name?.trim();
  if (directName) return directName.split(/[\\/]/).pop() || directName;

  const storageName = storagePath?.split("/").pop();
  if (storageName) return storageName;

  try {
    const urlName = new URL(fallbackUrl).pathname.split("/").pop();
    return urlName ? decodeURIComponent(urlName) : "dealer-attachment";
  } catch {
    return "dealer-attachment";
  }
}

function getAttachmentStoragePath(file: Attachment) {
  if (file.storage_path?.trim()) return normalizeAttachmentStoragePath(file.storage_path);

  const value = file.file_url?.trim();
  if (!value) return null;

  const bucketPath = extractStoragePathFromUrl(value);
  if (bucketPath) return bucketPath;

  return normalizeAttachmentStoragePath(value);
}

function extractStoragePathFromUrl(value: string) {
  try {
    const url = new URL(value);
    const marker =
      ["/storage/v1/object/public/", "/storage/v1/object/sign/"].find((item) =>
        url.pathname.includes(item),
      ) ?? null;
    if (!marker) return null;
    const markerIndex = url.pathname.indexOf(marker);

    const objectPath = decodeURIComponent(url.pathname.slice(markerIndex + marker.length));
    const [, ...pathParts] = objectPath.split("/");
    return normalizeAttachmentStoragePath(pathParts.join("/"));
  } catch {
    return normalizeAttachmentStoragePath(value);
  }
}

function normalizeAttachmentStoragePath(value: string | null | undefined) {
  const normalized = (value ?? "").trim().replace(/^\/+/, "");
  if (!normalized) return null;

  const parts = normalized.split("/");
  const [firstPart, ...restParts] = parts;
  if (firstPart === DEALER_BUCKET) return restParts.join("/") || null;
  if (restParts.length > 0 && firstPart.includes("dealer") && firstPart.includes("_")) {
    return restParts.join("/") || null;
  }

  return normalized;
}

function logDealerFileOperation(
  action: string,
  storagePath: string | null,
  attachment?: Attachment,
) {
  console.log("BUCKET USED:", DEALER_BUCKET);
  console.log("FILE PATH:", storagePath);
  console.log({
    action,
    attachment,
    bucket: DEALER_BUCKET,
    path: storagePath,
  });
}

function HeroFact({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="group flex min-h-14 min-w-0 items-center gap-3 rounded-lg border bg-background px-3 py-2.5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-accent/25 hover:shadow-md">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground transition-colors group-hover:bg-accent/10 group-hover:text-accent">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="truncate text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-base font-semibold">{value}</p>
      </div>
    </div>
  );
}

function MetricChip({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="group flex min-h-16 min-w-0 items-center gap-3 rounded-lg border bg-card px-3 py-3 shadow-sm transition-all hover:-translate-y-0.5 hover:border-accent/25 hover:shadow-md">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-primary transition-colors group-hover:bg-accent/10 group-hover:text-accent">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="truncate text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-base font-semibold">{value}</p>
      </div>
    </div>
  );
}

function InfoLine({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="min-w-0 rounded-lg border bg-background px-3 py-2">
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 truncate text-sm font-semibold">{value || "Not set"}</p>
    </div>
  );
}

function InfoBlock({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string | null;
}) {
  if (!value) return null;
  return (
    <div className="rounded-lg border bg-background p-3">
      <div className="mb-2 flex items-center gap-2">
        <Icon className="h-4 w-4 text-muted-foreground" />
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
      </div>
      <p className="whitespace-pre-wrap text-sm">{value}</p>
    </div>
  );
}

function MemoryRow({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border bg-background px-3 py-2.5">
      <div className="min-w-0">
        <p className="text-sm font-semibold">{label}</p>
        <p className="truncate text-xs text-muted-foreground">{detail}</p>
      </div>
      <p className="text-lg font-semibold">{value}</p>
    </div>
  );
}

function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-lg border border-dashed bg-card px-4 py-10 text-center shadow-sm">
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-secondary text-primary">
        <Icon className="h-5 w-5" />
      </div>
      <p className="font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}

type ComboboxOption = {
  value: string;
  label: string;
  description?: string;
};

function Combobox({
  value,
  options,
  placeholder,
  searchPlaceholder,
  emptyText,
  disabled,
  onChange,
}: {
  value: string;
  options: ComboboxOption[];
  placeholder: string;
  searchPlaceholder: string;
  emptyText: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className="h-10 w-full justify-between rounded-lg bg-background px-3 font-normal"
        >
          <span className="min-w-0 truncate text-left">{selected?.label || placeholder}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={`${option.label} ${option.description ?? ""}`}
                  onSelect={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn("h-4 w-4", option.value === value ? "opacity-100" : "opacity-0")}
                  />
                  <span className="min-w-0">
                    <span className="block truncate">{option.label}</span>
                    {option.description && (
                      <span className="block truncate text-xs text-muted-foreground">
                        {option.description}
                      </span>
                    )}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function filterPricingRows(
  rows: Pricing[],
  filters: {
    category: string;
    color: string;
    material: string;
    productType: string;
    size: string;
    surfaceType: string;
    search: string;
  },
) {
  const searchTokens = normalizeText(filters.search).split(/\s+/).filter(Boolean);
  return rows.filter((row) => {
    const parts = getPricingDisplayParts(row);
    const category = resolvePricingCategory(row);
    const productType = getPricingProductType(row);
    const matchesCategory =
      filters.category === ALL_FILTER_VALUE ||
      normalizeText(category) === normalizeText(filters.category);
    const matchesProductType =
      filters.productType === ALL_FILTER_VALUE ||
      normalizeText(productType) === normalizeText(filters.productType);
    const matchesColor =
      filters.color === ALL_FILTER_VALUE ||
      normalizeText(parts.color) === normalizeText(filters.color);
    const matchesMaterial =
      filters.material === ALL_FILTER_VALUE ||
      normalizeText(parts.material) === normalizeText(filters.material);
    const matchesSize =
      filters.size === ALL_FILTER_VALUE ||
      normalizeText(parts.size) === normalizeText(filters.size);
    const matchesSurfaceType =
      filters.surfaceType === ALL_FILTER_VALUE ||
      normalizeText(parts.surfaceType) === normalizeText(filters.surfaceType);
    const searchableText = normalizeText(
      [
        category,
        productType,
        row.item,
        row.variant,
        parts.color,
        parts.material,
        parts.finish,
        parts.size,
        parts.sizeId,
        parts.sizeOd,
        parts.surfaceType,
        parts.diameter,
        parts.thickness,
        parts.hookType,
        row.notes,
      ]
        .filter(Boolean)
        .join(" "),
    );

    return (
      matchesCategory &&
      matchesProductType &&
      matchesColor &&
      matchesMaterial &&
      matchesSize &&
      matchesSurfaceType &&
      searchTokens.every((token) => searchableText.includes(token))
    );
  });
}

function resolvePricingCategory(row: Partial<Pick<Pricing, "category" | "item" | "product_type">>) {
  if (isPricingCategory(row.category)) return row.category;
  const text = normalizeText(`${row.product_type ?? ""} ${row.item ?? ""}`);
  if (
    PRICING_CATEGORY_CONFIGS.Keyrings.productTypes.some((item) =>
      text.includes(normalizeText(item)),
    )
  ) {
    return "Keyrings";
  }
  if (
    PRICING_CATEGORY_CONFIGS["Snap Hook"].productTypes.some((item) =>
      text.includes(normalizeText(item)),
    )
  ) {
    return "Snap Hook";
  }
  if (
    PRICING_CATEGORY_CONFIGS.Thimble.productTypes.some((item) => text.includes(normalizeText(item)))
  ) {
    return "Thimble";
  }
  return "Rope";
}

function getPricingProductType(row: Pick<Pricing, "item" | "product_type">) {
  return cleanVariantValue(row.product_type) || cleanVariantValue(row.item) || "Item not set";
}

function getPricingDisplayParts(
  row: Partial<
    Pick<
      Pricing,
      | "category"
      | "color"
      | "diameter"
      | "finish"
      | "hook_type"
      | "item"
      | "material"
      | "product_type"
      | "size"
      | "size_id"
      | "size_od"
      | "surface_type"
      | "thickness"
      | "variant"
    >
  >,
) {
  const category = resolvePricingCategory(row);
  const parts = parseVariantLabel(row.variant ?? null);
  const config = getPricingCategoryConfig(category);
  const variantText = row.variant ?? "";
  const finishOptions =
    category === "Keyrings"
      ? PRICING_CATEGORY_CONFIGS["Keyrings"].finishes
      : category === "Snap Hook"
        ? PRICING_CATEGORY_CONFIGS["Snap Hook"].finishes
        : category === "Thimble"
          ? PRICING_CATEGORY_CONFIGS.Thimble.finishes
          : [];
  return {
    color:
      cleanVariantValue(row.color) ||
      findKnownOptionInText(config?.colors ?? [], variantText) ||
      parts.color,
    diameter: cleanVariantValue(row.diameter) || parts.diameter,
    finish: cleanVariantValue(row.finish) || findKnownOptionInText(finishOptions, variantText),
    hookType:
      cleanVariantValue(row.hook_type) ||
      findKnownOptionInText(
        category === "Snap Hook" ? PRICING_CATEGORY_CONFIGS["Snap Hook"].hookTypes : [],
        variantText,
      ),
    material:
      cleanVariantValue(row.material) ||
      findKnownOptionInText(config?.materials ?? [], variantText) ||
      parts.material,
    size:
      cleanVariantValue(row.size) ||
      findKnownOptionInText(
        category === "Snap Hook"
          ? PRICING_CATEGORY_CONFIGS["Snap Hook"].sizes
          : category === "Thimble"
            ? PRICING_CATEGORY_CONFIGS.Thimble.sizes
            : [],
        variantText,
      ),
    sizeId: cleanVariantValue(row.size_id) || extractKeyringSizes(row).sizeId,
    sizeOd: cleanVariantValue(row.size_od) || extractKeyringSizes(row).sizeOd,
    surfaceType:
      cleanVariantValue(row.surface_type) ||
      findKnownOptionInText(
        category === "Thimble" ? PRICING_CATEGORY_CONFIGS.Thimble.surfaceTypes : [],
        variantText,
      ),
    thickness:
      cleanVariantValue(row.thickness) ||
      findKnownOptionInText(
        category === "Keyrings" ? PRICING_CATEGORY_CONFIGS["Keyrings"].thicknesses : [],
        variantText,
      ),
  };
}

function getPricingTableDetailHeading(rows: Pricing[], categoryFilter: string) {
  if (categoryFilter !== ALL_FILTER_VALUE) {
    return getPricingCategoryConfig(categoryFilter)?.tableDetailLabel ?? "Details";
  }

  const categories = new Set(rows.map(resolvePricingCategory));
  if (categories.size === 1) {
    return getPricingCategoryConfig(Array.from(categories)[0])?.tableDetailLabel ?? "Details";
  }

  return "Category details";
}

function formatPricingTableDetails(row: Pricing) {
  const category = resolvePricingCategory(row);
  const parts = getPricingDisplayParts(row);
  if (category === "Keyrings") {
    return (
      [
        parts.material,
        parts.finish,
        formatKeyringSize(parts.sizeId, parts.sizeOd) || parts.size,
        parts.thickness,
      ]
        .filter(Boolean)
        .join(" • ") ||
      row.variant ||
      "Default"
    );
  }

  if (category === "Snap Hook") {
    return (
      [parts.size, parts.material, parts.hookType, parts.finish, parts.color]
        .filter(Boolean)
        .join(" • ") ||
      row.variant ||
      "Default"
    );
  }

  if (category === "Thimble") {
    return (
      [parts.material, parts.color || parts.finish, parts.size].filter(Boolean).join(" • ") ||
      row.variant ||
      "Default"
    );
  }

  return formatPricingVariant(row.variant, row.diameter) || "Default";
}

function findKnownOptionInText(options: readonly string[], text: string) {
  const normalizedText = normalizeText(text);
  return options.find((option) => normalizedText.includes(normalizeText(option))) ?? null;
}

function extractKeyringSizes(
  row: Partial<Pick<Pricing, "size" | "size_id" | "size_od" | "variant">> | null | undefined,
) {
  const text = `${row?.size ?? ""} ${row?.variant ?? ""}`;
  return {
    sizeId:
      cleanVariantValue(row?.size_id) ||
      findKnownOptionInText(PRICING_CATEGORY_CONFIGS["Keyrings"].idSizes, text),
    sizeOd:
      cleanVariantValue(row?.size_od) ||
      findKnownOptionInText(PRICING_CATEGORY_CONFIGS["Keyrings"].odSizes, text),
  };
}

function formatKeyringSize(sizeId: string | null | undefined, sizeOd: string | null | undefined) {
  return [cleanVariantValue(sizeId), cleanVariantValue(sizeOd)].filter(Boolean).join(" / ") || null;
}

function formatAccessoryVariant({
  color,
  finish,
  hookType,
  material,
  size,
  surfaceType,
  thickness,
}: {
  category: Extract<PricingCategory, "Keyrings" | "Snap Hook" | "Thimble">;
  color: string | null;
  finish: string | null;
  hookType?: string | null;
  material: string | null;
  size: string | null;
  surfaceType?: string | null;
  thickness?: string | null;
}) {
  return [color, material, finish, size, surfaceType, thickness, hookType]
    .map(cleanVariantValue)
    .filter(Boolean)
    .join(" • ");
}

function buildAccessoryUnitOptions(category: PricingCategory, currentUnit: string | null) {
  if (category === "Rope")
    return uniqueValues([normalizeUnit(currentUnit), ...COMMON_UNIT_OPTIONS]);
  return uniqueValues([...PRICING_CATEGORY_CONFIGS[category].units, normalizeUnit(currentUnit)]);
}

function toComboboxOptions(values: readonly string[], currentValue?: string | null) {
  return uniqueValues([
    ...values,
    currentValue && currentValue !== NONE_OPTION_VALUE ? cleanVariantValue(currentValue) : null,
  ]).map((value) => ({ value, label: value }));
}

function buildOptionalComboboxOptions(
  noneLabel: string,
  values: readonly string[],
  currentValue: string,
) {
  return [
    { value: NONE_OPTION_VALUE, label: noneLabel, description: "Optional" },
    ...toComboboxOptions(values, currentValue),
  ];
}

function buildPricingFacetOptions(
  rows: Pricing[],
  getValue: (row: Pricing) => string | null | undefined,
) {
  const seen = new Map<string, string>();
  rows.forEach((row) => {
    const value = cleanVariantValue(getValue(row));
    const key = normalizeText(value);
    if (key && !seen.has(key)) seen.set(key, value);
  });
  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
}

function findVariantByColorMaterial(
  inventory: InventoryItem | null,
  color: string | null,
  material: string | null,
  diameter: string | null,
) {
  if (!inventory || (!color && !material && !diameter)) return null;
  return (
    inventory.inventory_variants.find((variant) => {
      const matchesColor = !color || cleanVariantValue(variant.color) === color;
      const matchesMaterial = !material || cleanVariantValue(variant.material) === material;
      const matchesDiameter = !diameter || cleanVariantValue(variant.size) === diameter;
      return matchesColor && matchesMaterial && matchesDiameter;
    }) ?? null
  );
}

function findVariantByPricingLabel(inventory: InventoryItem | null, value: string | null) {
  if (!inventory || !value) return null;
  const parts = parseVariantLabel(value);
  return (
    findVariantByColorMaterial(inventory, parts.color, parts.material, parts.diameter) ??
    inventory.inventory_variants.find(
      (variant) =>
        normalizeText(formatVariantSelection(variant.color, variant.material, variant.size)) ===
        normalizeText(value),
    ) ??
    null
  );
}

function formatPricingVariant(value: string | null, diameter: string | null) {
  const parts = parseVariantLabel(value);
  return (
    formatVariantSelection(parts.color, parts.material, diameter || parts.diameter) || "Default"
  );
}

function formatVariantSelection(
  color: string | null | undefined,
  material: string | null | undefined,
  diameter: string | null | undefined,
) {
  return (
    [cleanVariantValue(color), cleanVariantValue(material), cleanVariantValue(diameter)]
      .filter(Boolean)
      .join(" \u2022 ") || null
  );
}

function buildPricingDropdownOptions({
  anyDescription,
  anyLabel,
  currentValue,
  presets,
}: {
  anyDescription: string;
  anyLabel: string;
  currentValue: string;
  presets: readonly string[];
}) {
  const values = uniqueValues([
    ...presets,
    currentValue === "__any" ? null : cleanVariantValue(currentValue),
  ]);
  return [
    { value: "__any", label: anyLabel, description: anyDescription },
    ...values.map((value) => ({ value, label: value })),
  ];
}

function getAllowedPricingDiameter(value: string | null | undefined) {
  const normalized = normalizeText(value);
  return PRICING_DIAMETER_OPTIONS.find((option) => normalizeText(option) === normalized) ?? null;
}

function parseVariantLabel(value: string | null) {
  const parts = (value ?? "")
    .split(/\s*(?:\/|\u2022)\s*/u)
    .map(cleanVariantValue)
    .filter(Boolean);
  const diameter = parts.find(isVariantDiameterToken) ?? null;
  const descriptiveParts = parts.filter(
    (part) => !isVariantDiameterToken(part) && !isIgnoredVariantToken(part),
  );
  return {
    color: descriptiveParts[0] ?? null,
    diameter,
    material: descriptiveParts.length > 1 ? descriptiveParts[descriptiveParts.length - 1] : null,
  };
}

function cleanVariantValue(value: string | null | undefined) {
  return (value ?? "").trim().replace(/\s+/g, " ");
}

function isVariantDiameterToken(value: string) {
  return /^(diameter\s*)?\d+(\.\d+)?\s*mm$/i.test(normalizeText(value));
}

function isIgnoredVariantToken(value: string) {
  const normalized = normalizeText(value);
  if (!normalized) return false;
  return (
    /^\d+(\.\d+)?\s*(cm|m|meter|meters|metre|metres|in|inch|inches|ft|feet|foot|pc|pcs|piece|pieces|unit|units)$/i.test(
      normalized,
    ) || /^(length|size|thickness|diameter)\b/i.test(normalized)
  );
}

function buildUnitOptions(
  inventory: InventoryItem | null,
  variant: InventoryVariant | null,
  currentUnit: string | null,
) {
  const priority = isParacordProduct(inventory) ? PARACORD_UNIT_OPTIONS : [];
  return uniqueValues([
    ...priority,
    normalizeUnit(variant?.unit),
    normalizeUnit(inventory?.unit),
    normalizeUnit(currentUnit),
    ...COMMON_UNIT_OPTIONS,
  ]);
}

function isParacordProduct(inventory: InventoryItem | null) {
  const text = normalizeText(`${inventory?.category ?? ""} ${inventory?.product_type ?? ""}`);
  return text.includes("rope") || text.includes("paracord") || text.includes("cord");
}

function normalizeText(value: string | null | undefined) {
  return (value ?? "").trim().toLowerCase();
}

function normalizeUnit(value: string | null | undefined) {
  if (!value?.trim()) return "";
  return formatUnitLabel(value);
}

function uniqueValues(values: Array<string | null | undefined>) {
  return Array.from(new Set(values.map((value) => value?.trim()).filter(Boolean) as string[]));
}

function formatPricePerUnit(
  price: number | string | null | undefined,
  unit: string | null | undefined,
) {
  return `${INR(Number(price || 0))} / ${formatUnitLabel(unit)}`;
}

function formatUnitLabel(unit: string | null | undefined) {
  const normalized = (unit ?? "").trim().toLowerCase();
  const unitMap: Record<string, string> = {
    m: "meter",
    meter: "meter",
    meters: "meter",
    metre: "meter",
    metres: "meter",
    ft: "feet",
    foot: "feet",
    feet: "feet",
    in: "inch",
    inch: "inch",
    inches: "inch",
    pc: "piece",
    pcs: "piece",
    piece: "piece",
    pieces: "piece",
    spool: "spool",
    spools: "spool",
    roll: "roll",
    rolls: "roll",
    pack: "pack",
    packs: "pack",
    kg: "kg",
    kilogram: "kg",
    kilograms: "kg",
    "per 100 pieces": "Per 100 Pieces",
    "per box": "Per Box",
    "per kg": "Per Kg",
    "per pack": "Per Pack",
    "per piece": "Per Piece",
    g: "gram",
    gm: "gram",
    gram: "gram",
    grams: "gram",
  };
  if (!normalized || /^\d+(\.\d+)?$/.test(normalized)) return "unit";
  return unitMap[normalized] ?? normalized;
}

async function deleteDealerWithRelatedRows(dealerId: string) {
  const { error: purchaseError } = await supabase
    .from("purchases")
    .delete()
    .eq("dealer_id", dealerId);
  if (purchaseError) throw purchaseError;

  const { error: dealerError } = await supabase.from("dealers").delete().eq("id", dealerId);
  if (dealerError) throw dealerError;
}

type DealerNote = {
  timestamp: string | null;
  text: string;
};

function parseDealerNotes(notes: string | null, fallbackDate: string | null): DealerNote[] {
  return (notes ?? "")
    .split(/\n{2,}/)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const match = entry.match(/^(\d{4}-\d{2}-\d{2}T[^\s]+)\s+\u2022\s+([\s\S]*)$/);
      return {
        timestamp: match?.[1] ?? fallbackDate,
        text: match?.[2] ?? entry,
      };
    })
    .sort((a, b) => Date.parse(b.timestamp ?? "") - Date.parse(a.timestamp ?? ""));
}

function getInitials(value: string) {
  const words = value.trim().split(/\s+/).filter(Boolean);
  const initials = words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
  return initials || "S";
}

function truncateText(value: string, maxLength: number) {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 3).trimEnd()}...`;
}

function toNullableNumber(value: string) {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function average(values: number[]) {
  const realValues = values.filter((value) => Number.isFinite(value));
  if (realValues.length === 0) return null;
  return realValues.reduce((sum, value) => sum + value, 0) / realValues.length;
}

function daysBetween(start: string, end: string) {
  const startDate = Date.parse(`${start.slice(0, 10)}T00:00:00`);
  const endDate = Date.parse(`${end.slice(0, 10)}T00:00:00`);
  return Math.max(0, Math.round((endDate - startDate) / 86_400_000));
}

function formatRating(value: number | null) {
  if (value === null || value === undefined) return "Not rated";
  return `${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 1 })}/5`;
}

function formatDays(value: number | null) {
  if (value === null || value === undefined) return "No data";
  return `${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 1 })} days`;
}

function formatPercent(value: number | null) {
  if (value === null || value === undefined) return "No data";
  return `${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 0 })}%`;
}

function formatQuantity(value: number | null, unit: string | null) {
  if (value === null || value === undefined) return unit || "Not set";
  return `${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ""}`;
}

function formatDateOnly(value: string) {
  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatPriority(priority: string | null) {
  if (!priority) return "Standard";
  return priority.charAt(0).toUpperCase() + priority.slice(1);
}

function priorityClass(priority: string | null) {
  const base = "w-fit rounded-md";
  if (priority === "critical") return `${base} bg-destructive text-destructive-foreground`;
  if (priority === "high") return `${base} bg-accent text-accent-foreground`;
  if (priority === "backup") return `${base} bg-muted text-muted-foreground hover:bg-muted`;
  return `${base} bg-secondary text-secondary-foreground hover:bg-secondary`;
}

function severityClass(severity: string | null) {
  const base = "rounded-md";
  if (severity === "critical") return `${base} bg-destructive text-destructive-foreground`;
  if (severity === "high")
    return `${base} border-destructive/30 bg-destructive/10 text-destructive`;
  if (severity === "low") return `${base} bg-muted text-muted-foreground hover:bg-muted`;
  return `${base} bg-accent/15 text-accent hover:bg-accent/15`;
}
