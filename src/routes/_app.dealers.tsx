import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Building2,
  Check,
  ChevronsUpDown,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Star,
  Tags,
  Trash2,
  Upload,
  WalletCards,
  X,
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
import { Checkbox } from "@/components/ui/checkbox";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentUserId } from "@/lib/auth";
import { INR } from "@/lib/format";
import {
  buildDealerNotes,
  friendlyErrorMessage,
  splitDealerNotes as splitDealerNotesMeta,
  type DealerMeta,
} from "@/lib/supabase-compat";
import { cn } from "@/lib/utils";
import { withLocalDealerMockRows } from "@/mock/dealerMock";

export const Route = createFileRoute("/_app/dealers")({ component: DealersPage });

type Dealer = {
  id: string;
  dealer_id?: string | null;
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

type SupplyRow = {
  dealer_id: string;
  item_name: string | null;
  supplied_on: string | null;
  payment_status: string | null;
  cost: number | null;
};

type IssueRow = {
  dealer_id: string;
  is_resolved: boolean;
};

type PricingRow = {
  dealer_id: string;
  item: string;
  price: number;
  unit: string;
  variant: string | null;
  date_added: string;
  created_at: string;
};

type DealerCreate = {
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
  quality_rating: number | null;
  reliability_rating: number | null;
  average_delivery_days: number | null;
  on_time_delivery_percent: number | null;
  supplier_priority: string;
  preferred_supplier: boolean;
};

type DealerFormPayload = DealerCreate & {
  profileImageFile: File | null;
};

type DealersQueryResult = {
  dealers: Dealer[];
  history: SupplyRow[];
  issues: IssueRow[];
  pricing: PricingRow[];
};

const EMPTY_DEALERS: Dealer[] = [];
const EMPTY_HISTORY: SupplyRow[] = [];
const EMPTY_ISSUES: IssueRow[] = [];
const EMPTY_PRICING: PricingRow[] = [];
const COMMON_SUPPLY_OPTIONS = [
  "Rope",
  "550 Cord",
  "Micro Cord",
  "Buckles",
  "Carabiners",
  "Keyrings",
  "Packaging",
  "Hardware",
  "Hooks",
  "Clips",
  "Tools",
  "Webbing",
  "Accessories",
] as const;
const RATING_OPTIONS = ["0", "1", "2", "3", "4", "5"] as const;
const PAYMENT_METHODS = ["UPI", "Cheque", "NFT", "Cash", "Bank Transfer"] as const;
const DEALER_BUCKET = "expense-files";
const DEALER_PROFILE_IMAGE_FOLDER = "dealer-profile-images";
const MAX_PROFILE_IMAGE_BYTES = 5 * 1024 * 1024;

type PaymentMethod = (typeof PAYMENT_METHODS)[number];

function getDealerUuid(dealer: Pick<Dealer, "id" | "dealer_id">) {
  return dealer.id || dealer.dealer_id || "";
}

async function uploadDealerProfileImage(dealerId: string, file: File) {
  if (!dealerId) throw new Error("Dealer ID is missing");
  if (!file.type.startsWith("image/"))
    throw new Error("Choose an image file for the profile photo");
  if (file.size > MAX_PROFILE_IMAGE_BYTES) throw new Error("Profile photo must be 5 MB or smaller");

  const safeName = file.name.replace(/[^a-z0-9._-]+/gi, "-").replace(/^-+|-+$/g, "");
  const fileName = safeName || "profile-image";
  const path = `${DEALER_PROFILE_IMAGE_FOLDER}/${dealerId}/${crypto.randomUUID()}-${fileName}`;
  const { error: uploadError } = await supabase.storage.from(DEALER_BUCKET).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (uploadError) throw uploadError;

  return supabase.storage.from(DEALER_BUCKET).getPublicUrl(path).data.publicUrl;
}

async function updateDealerProfileImageUrl(dealerId: string, profileImageUrl: string) {
  const { data, error: readError } = await supabase
    .from("dealers")
    .select("notes")
    .eq("id", dealerId)
    .maybeSingle();
  if (readError) throw readError;
  const { meta, notes } = splitDealerNotesMeta(data?.notes);
  const { error } = await supabase
    .from("dealers")
    .update({ notes: buildDealerNotes(notes, { ...meta, profile_image_url: profileImageUrl }) })
    .eq("id", dealerId);
  if (error) throw error;
}

function normalizeDealer(
  row: Partial<Omit<Dealer, "created_at">> & { created_at?: string | null; notes?: string | null },
): Dealer {
  const { meta, notes } = splitDealerNotesMeta(row.notes);
  return {
    id: row.id || row.dealer_id || "",
    dealer_id: row.dealer_id,
    dealer_name: row.dealer_name || "Unnamed supplier",
    company_name: row.company_name ?? meta.company_name ?? null,
    contact_person: row.contact_person ?? null,
    phone: row.phone ?? null,
    whatsapp: row.whatsapp ?? meta.whatsapp ?? null,
    email: row.email ?? null,
    address: row.address ?? null,
    gst_number: row.gst_number ?? meta.gst_number ?? null,
    website: row.website ?? meta.website ?? null,
    categories_supplied: Array.isArray(row.categories_supplied)
      ? row.categories_supplied
      : (meta.categories_supplied ?? []),
    notes: notes || null,
    payment_terms: row.payment_terms ?? meta.payment_terms ?? null,
    bank_details: row.bank_details ?? meta.bank_details ?? null,
    is_active: row.is_active ?? meta.is_active ?? true,
    created_at: row.created_at || new Date().toISOString(),
    quality_rating: row.quality_rating ?? meta.quality_rating ?? null,
    reliability_rating: row.reliability_rating ?? meta.reliability_rating ?? null,
    average_delivery_days: row.average_delivery_days ?? meta.average_delivery_days ?? null,
    on_time_delivery_percent: row.on_time_delivery_percent ?? meta.on_time_delivery_percent ?? null,
    supplier_priority: row.supplier_priority || meta.supplier_priority || "standard",
    last_order_date: row.last_order_date ?? meta.last_order_date ?? null,
    total_orders: Number(row.total_orders ?? meta.total_orders ?? 0),
    total_amount_spent: Number(row.total_amount_spent ?? meta.total_amount_spent ?? 0),
    preferred_supplier: row.preferred_supplier ?? meta.preferred_supplier ?? false,
    profile_image_url: row.profile_image_url ?? meta.profile_image_url ?? null,
  };
}

function dealerMetaFromPayload(payload: DealerCreate, profileImageUrl?: string | null): DealerMeta {
  return {
    company_name: payload.company_name,
    whatsapp: payload.whatsapp,
    gst_number: payload.gst_number,
    website: payload.website,
    categories_supplied: payload.categories_supplied,
    payment_terms: payload.payment_terms,
    bank_details: payload.bank_details,
    is_active: payload.is_active,
    quality_rating: payload.quality_rating,
    reliability_rating: payload.reliability_rating,
    average_delivery_days: payload.average_delivery_days,
    on_time_delivery_percent: payload.on_time_delivery_percent,
    supplier_priority: payload.supplier_priority,
    preferred_supplier: payload.preferred_supplier,
    profile_image_url: profileImageUrl,
  };
}

function toDealerWritePayload(
  payload: DealerCreate,
  profileImageUrl?: string | null,
  createdBy?: string,
) {
  return {
    dealer_name: payload.dealer_name,
    contact_person: payload.contact_person,
    phone: payload.phone,
    email: payload.email,
    address: payload.address,
    notes: buildDealerNotes(payload.notes, dealerMetaFromPayload(payload, profileImageUrl)),
    ...(createdBy ? { created_by: createdBy } : {}),
  };
}

function DealersPage() {
  const path = useRouterState({ select: (state) => state.location.pathname });
  if (path !== "/dealers") return <Outlet />;
  return <DealersHome />;
}

function DealersHome() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [dealerToEdit, setDealerToEdit] = useState<Dealer | null>(null);
  const [dealerToDelete, setDealerToDelete] = useState<Dealer | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["dealers"],
    queryFn: async () => {
      const { data: dealers, error: dealersError } = await supabase
        .from("dealers")
        .select("*")
        .order("created_at", { ascending: false });
      if (dealersError) throw dealersError;

      const ids = (dealers ?? []).map((dealer) => dealer.id).filter(Boolean);
      let history: SupplyRow[] = [];
      let issues: IssueRow[] = [];
      let pricing: PricingRow[] = [];
      if (ids.length > 0) {
        const { data: historyRows, error: historyError } = await supabase
          .from("purchases")
          .select("dealer_id, purchase_date, total_amount, quantity, created_at")
          .in("dealer_id", ids)
          .order("purchase_date", { ascending: false })
          .order("created_at", { ascending: false });
        if (historyError) throw historyError;
        history = (historyRows ?? []).map((row) => ({
          dealer_id: row.dealer_id ?? "",
          item_name: "Purchase",
          supplied_on: row.purchase_date,
          payment_status: null,
          cost: row.total_amount,
        }));
        issues = [];
        pricing = [];
      }

      return {
        dealers: withLocalDealerMockRows((dealers ?? []).map((dealer) => normalizeDealer(dealer))),
        history,
        issues,
        pricing,
      };
    },
  });

  const createDealer = useMutation({
    mutationFn: async (dealer: DealerFormPayload) => {
      const { profileImageFile, ...dealerPayload } = dealer;
      const userId = await getCurrentUserId();
      const checks = await Promise.all([
        dealerPayload.email
          ? supabase.from("dealers").select("id").eq("email", dealerPayload.email).limit(1)
          : Promise.resolve({ data: [], error: null }),
        dealerPayload.phone
          ? supabase.from("dealers").select("id").eq("phone", dealerPayload.phone).limit(1)
          : Promise.resolve({ data: [], error: null }),
      ]);

      const duplicateError = checks.find((result) => result.error)?.error;
      if (duplicateError) throw duplicateError;
      if (checks.some((result) => (result.data?.length ?? 0) > 0)) {
        throw new Error("A dealer with this email or phone already exists");
      }

      const { data: insertedDealer, error: insertError } = await supabase
        .from("dealers")
        .insert(toDealerWritePayload(dealerPayload, null, userId))
        .select("id")
        .single();
      if (insertError) throw insertError;

      if (profileImageFile) {
        const dealerId = insertedDealer?.id ?? "";
        const profileImageUrl = await uploadDealerProfileImage(dealerId, profileImageFile);
        await updateDealerProfileImageUrl(dealerId, profileImageUrl);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dealers"] });
      toast.success("Supplier added");
      setOpen(false);
    },
    onError: (err) => toast.error(friendlyErrorMessage(err, "Could not save supplier")),
  });

  const updateDealer = useMutation({
    mutationFn: async ({ dealer, updates }: { dealer: Dealer; updates: DealerFormPayload }) => {
      const dealerId = getDealerUuid(dealer);
      if (!dealerId) throw new Error("Dealer ID is missing");
      const { profileImageFile, ...dealerPayload } = updates;
      const nextProfileImageUrl = profileImageFile
        ? await uploadDealerProfileImage(dealerId, profileImageFile)
        : null;
      const writePayload = toDealerWritePayload(
        dealerPayload,
        nextProfileImageUrl || dealer.profile_image_url,
      );

      const { error: updateError } = await supabase
        .from("dealers")
        .update(writePayload)
        .eq("id", dealerId);
      if (updateError) throw updateError;

      return dealerId;
    },
    onSuccess: (dealerId) => {
      qc.invalidateQueries({ queryKey: ["dealers"] });
      qc.invalidateQueries({ queryKey: ["dealer", dealerId] });
      toast.success("Supplier updated");
      setDealerToEdit(null);
    },
    onError: (err) => toast.error(friendlyErrorMessage(err, "Could not update supplier")),
  });

  const deleteDealer = useMutation({
    mutationFn: async (dealer: Dealer) => {
      const dealerId = getDealerUuid(dealer);
      if (!dealerId) throw new Error("Dealer ID is missing");
      await deleteDealerWithRelatedRows(dealerId);
    },
    onMutate: async (dealer) => {
      const dealerId = getDealerUuid(dealer);
      await qc.cancelQueries({ queryKey: ["dealers"] });
      const previous = qc.getQueryData<DealersQueryResult>(["dealers"]);

      if (dealerId && previous) {
        qc.setQueryData<DealersQueryResult>(["dealers"], {
          dealers: previous.dealers.filter((row) => getDealerUuid(row) !== dealerId),
          history: previous.history.filter((row) => row.dealer_id !== dealerId),
          issues: previous.issues.filter((row) => row.dealer_id !== dealerId),
          pricing: previous.pricing.filter((row) => row.dealer_id !== dealerId),
        });
      }

      setDealerToDelete(null);
      return { previous };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dealers"] });
      toast.success("Supplier deleted");
    },
    onError: (err, _dealer, context) => {
      if (context?.previous) qc.setQueryData(["dealers"], context.previous);
      toast.error(friendlyErrorMessage(err, "Could not delete supplier"));
    },
  });

  const dealers = data?.dealers ?? EMPTY_DEALERS;
  const history = data?.history ?? EMPTY_HISTORY;
  const issues = data?.issues ?? EMPTY_ISSUES;
  const pricing = data?.pricing ?? EMPTY_PRICING;

  const historyByDealer = useMemo(() => {
    const map = new Map<string, SupplyRow[]>();
    history.forEach((row) => map.set(row.dealer_id, [...(map.get(row.dealer_id) ?? []), row]));
    return map;
  }, [history]);

  const openIssuesByDealer = useMemo(() => {
    const map = new Map<string, number>();
    issues.forEach((issue) => {
      if (!issue.is_resolved) map.set(issue.dealer_id, (map.get(issue.dealer_id) ?? 0) + 1);
    });
    return map;
  }, [issues]);

  const latestPricingByDealer = useMemo(() => {
    const map = new Map<string, PricingRow>();
    pricing
      .slice()
      .sort((a, b) => {
        const dateDiff = Date.parse(b.date_added) - Date.parse(a.date_added);
        if (dateDiff !== 0) return dateDiff;
        return Date.parse(b.created_at) - Date.parse(a.created_at);
      })
      .forEach((row) => {
        if (!map.has(row.dealer_id)) map.set(row.dealer_id, row);
      });
    return map;
  }, [pricing]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return dealers;
    return dealers.filter((dealer) =>
      [
        dealer.dealer_name,
        dealer.company_name,
        dealer.contact_person,
        dealer.phone,
        dealer.whatsapp,
        dealer.email,
        dealer.address,
        dealer.gst_number,
        dealer.notes,
        dealer.supplier_priority,
        latestPricingByDealer.get(getDealerUuid(dealer))?.item,
        latestPricingByDealer.get(getDealerUuid(dealer))?.variant,
        dealer.categories_supplied?.join(" "),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [dealers, latestPricingByDealer, query]);

  const snapshots = useMemo(
    () =>
      dealers.map((dealer) => {
        const dealerId = getDealerUuid(dealer);
        const supplies = historyByDealer.get(dealerId) ?? [];
        return {
          dealer,
          totalOrders: dealer.total_orders || supplies.length,
          totalSpent:
            Number(dealer.total_amount_spent || 0) ||
            supplies.reduce((sum, row) => sum + Number(row.cost || 0), 0),
          lastOrder: dealer.last_order_date || supplies[0]?.supplied_on || null,
          openIssues: openIssuesByDealer.get(dealerId) ?? 0,
        };
      }),
    [dealers, historyByDealer, openIssuesByDealer],
  );

  const dashboard = useMemo(
    () => ({
      suppliers: dealers.length,
      preferred: dealers.filter((dealer) => dealer.preferred_supplier).length,
      totalSpent: snapshots.reduce((sum, row) => sum + row.totalSpent, 0),
      openIssues: snapshots.reduce((sum, row) => sum + row.openIssues, 0),
    }),
    [dealers, snapshots],
  );

  return (
    <div className="space-y-4 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 shadow-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">
            Supplier operations
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-foreground">Dealers</h1>
        </div>
        <Button
          size="sm"
          className="bg-accent text-accent-foreground hover:opacity-95"
          onClick={() => {
            setDealerToEdit(null);
            setOpen(true);
          }}
        >
          <Plus className="h-4 w-4" /> Add supplier
        </Button>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <StatChip icon={Building2} label="Suppliers" value={dashboard.suppliers.toString()} />
        <StatChip icon={ShieldCheck} label="Preferred" value={dashboard.preferred.toString()} />
        <StatChip icon={WalletCards} label="Tracked spend" value={INR(dashboard.totalSpent)} />
        <StatChip
          icon={AlertTriangle}
          label="Open issues"
          value={dashboard.openIssues.toString()}
        />
      </div>

      <Card className="rounded-lg border-white/80 bg-card shadow-sm">
        <CardContent className="p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search supplier, priority, GST, products..."
              className="h-10 rounded-lg bg-background pl-9"
            />
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <Card>
          <CardContent className="space-y-2 p-3">
            {[0, 1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-16 rounded-lg" />
            ))}
          </CardContent>
        </Card>
      ) : error ? (
        <StateCard
          title="Could not load suppliers"
          description={error.message || "Please check Supabase migrations and access policies."}
        />
      ) : filtered.length === 0 ? (
        <StateCard
          title="No suppliers found"
          description="Add a supplier to begin tracking pricing, issues, orders, and delivery performance."
        />
      ) : (
        <Card className="overflow-hidden rounded-lg border-white/80 bg-card shadow-sm">
          <CardContent className="p-0">
            <div className="hidden grid-cols-[1.45fr_.72fr_.8fr_1fr_.8fr_.62fr_.4fr] border-b bg-muted/50 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground xl:grid">
              <span>Supplier/company</span>
              <span>Priority</span>
              <span>Rating</span>
              <span>Latest pricing</span>
              <span>Spend</span>
              <span>Issues</span>
              <span>Actions</span>
            </div>
            <div className="divide-y">
              {filtered.map((dealer) => {
                const dealerId = getDealerUuid(dealer);
                const supplies = historyByDealer.get(dealerId) ?? [];
                const latestPricing = latestPricingByDealer.get(dealerId);
                const totalOrders = dealer.total_orders || supplies.length;
                const totalSpent =
                  Number(dealer.total_amount_spent || 0) ||
                  supplies.reduce((sum, row) => sum + Number(row.cost || 0), 0);
                const openIssues = openIssuesByDealer.get(dealerId) ?? 0;

                return (
                  <div
                    key={dealerId}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (!dealerId) return toast.error("Dealer ID is missing");
                      navigate({ to: "/dealers/$id", params: { id: dealerId } });
                    }}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter" && event.key !== " ") return;
                      event.preventDefault();
                      if (!dealerId) return toast.error("Dealer ID is missing");
                      navigate({ to: "/dealers/$id", params: { id: dealerId } });
                    }}
                    className="grid w-full cursor-pointer gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/35 xl:grid-cols-[1.45fr_.72fr_.8fr_1fr_.8fr_.62fr_.4fr] xl:items-center"
                  >
                    <Cell
                      icon={Building2}
                      primary={dealer.company_name || dealer.dealer_name}
                      secondary={dealer.contact_person || dealer.email || dealer.phone}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={priorityClass(dealer.supplier_priority)}>
                        {formatPriority(dealer.supplier_priority)}
                      </Badge>
                      {dealer.preferred_supplier && (
                        <Badge className="rounded-md bg-success/10 text-success hover:bg-success/10">
                          Preferred
                        </Badge>
                      )}
                    </div>
                    <DealerStarRating
                      quality={dealer.quality_rating}
                      reliability={dealer.reliability_rating}
                    />
                    <Cell
                      primary={
                        latestPricing
                          ? formatPricePerUnit(latestPricing.price, latestPricing.unit)
                          : "No pricing"
                      }
                      secondary={latestPricing ? latestPricing.item : null}
                    />
                    <Cell
                      icon={WalletCards}
                      primary={INR(totalSpent)}
                      secondary={`${totalOrders.toLocaleString("en-IN")} orders`}
                    />
                    <Badge
                      variant="outline"
                      className={
                        openIssues > 0
                          ? "w-fit rounded-md border-destructive/30 bg-destructive/10 text-destructive"
                          : "w-fit rounded-md border-success/30 bg-success/10 text-success"
                      }
                    >
                      {openIssues > 0 ? `${openIssues} open` : "Clear"}
                    </Badge>
                    <div
                      className="flex items-center gap-1 xl:justify-end"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 rounded-md text-muted-foreground hover:text-foreground"
                        aria-label={`Edit ${dealer.dealer_name}`}
                        onClick={() => {
                          setDealerToEdit(dealer);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <DealerDialog
        open={open}
        setOpen={setOpen}
        onSubmit={(dealer) => createDealer.mutate(dealer)}
        saving={createDealer.isPending}
      />
      <DealerDialog
        open={Boolean(dealerToEdit)}
        setOpen={(value) => {
          if (!value) setDealerToEdit(null);
        }}
        initialDealer={dealerToEdit}
        onSubmit={(updates) => {
          if (dealerToEdit) updateDealer.mutate({ dealer: dealerToEdit, updates });
        }}
        saving={updateDealer.isPending}
      />
      <DeleteDealerDialog
        dealer={dealerToDelete}
        deleting={deleteDealer.isPending}
        onOpenChange={(value) => {
          if (!value && !deleteDealer.isPending) setDealerToDelete(null);
        }}
        onConfirm={() => {
          if (dealerToDelete) deleteDealer.mutate(dealerToDelete);
        }}
      />
    </div>
  );
}

function DealerDialog({
  open,
  setOpen,
  initialDealer,
  onSubmit,
  saving,
}: {
  open: boolean;
  setOpen: (value: boolean) => void;
  initialDealer?: Dealer | null;
  onSubmit: (dealer: DealerFormPayload) => void;
  saving: boolean;
}) {
  const isEditing = Boolean(initialDealer);
  const [companyName, setCompanyName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [gst, setGst] = useState("");
  const [website, setWebsite] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [upiId, setUpiId] = useState("");
  const [upiName, setUpiName] = useState("");
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [branchName, setBranchName] = useState("");
  const [notes, setNotes] = useState("");
  const [qualityRating, setQualityRating] = useState("0");
  const [reliabilityRating, setReliabilityRating] = useState("0");
  const [averageDeliveryDays, setAverageDeliveryDays] = useState("");
  const [onTimePercent, setOnTimePercent] = useState("");
  const [supplierPriority, setSupplierPriority] = useState("standard");
  const [preferredSupplier, setPreferredSupplier] = useState(false);
  const [profileImageFile, setProfileImageFile] = useState<File | null>(null);
  const [profileImagePreview, setProfileImagePreview] = useState<string | null>(null);
  const [profileInputKey, setProfileInputKey] = useState(0);

  const reset = () => {
    setCompanyName("");
    setContactPerson("");
    setPhone("");
    setWhatsapp("");
    setEmail("");
    setAddress("");
    setGst("");
    setWebsite("");
    setCategories([]);
    setPaymentMethods([]);
    setUpiId("");
    setUpiName("");
    setAccountName("");
    setAccountNumber("");
    setIfscCode("");
    setBranchName("");
    setNotes("");
    setQualityRating("0");
    setReliabilityRating("0");
    setAverageDeliveryDays("");
    setOnTimePercent("");
    setSupplierPriority("standard");
    setPreferredSupplier(false);
    setProfileImageFile(null);
    setProfileImagePreview(null);
    setProfileInputKey((value) => value + 1);
  };

  const hydrate = (dealer: Dealer) => {
    const payment = parsePaymentDetails(dealer.bank_details);
    setCompanyName(dealer.company_name || dealer.dealer_name || "");
    setContactPerson(dealer.contact_person ?? "");
    setPhone(dealer.phone ?? "");
    setWhatsapp(dealer.whatsapp ?? "");
    setEmail(dealer.email ?? "");
    setAddress(dealer.address ?? "");
    setGst(dealer.gst_number ?? "");
    setWebsite(dealer.website ?? "");
    setCategories(Array.isArray(dealer.categories_supplied) ? dealer.categories_supplied : []);
    setPaymentMethods(payment.methods);
    setUpiId(payment.upiId);
    setUpiName(payment.upiName);
    setAccountName(payment.accountName);
    setAccountNumber(payment.accountNumber);
    setIfscCode(payment.ifscCode);
    setBranchName(payment.branchName);
    setNotes(dealer.notes ?? "");
    setQualityRating(String(dealer.quality_rating ?? 0));
    setReliabilityRating(String(dealer.reliability_rating ?? 0));
    setAverageDeliveryDays(
      dealer.average_delivery_days === null || dealer.average_delivery_days === undefined
        ? ""
        : String(dealer.average_delivery_days),
    );
    setOnTimePercent(
      dealer.on_time_delivery_percent === null || dealer.on_time_delivery_percent === undefined
        ? ""
        : String(dealer.on_time_delivery_percent),
    );
    setSupplierPriority(dealer.supplier_priority || "standard");
    setPreferredSupplier(dealer.preferred_supplier ?? false);
    setProfileImageFile(null);
    setProfileImagePreview(dealer.profile_image_url ?? null);
    setProfileInputKey((value) => value + 1);
  };

  useEffect(() => {
    if (!open) return;
    if (initialDealer) hydrate(initialDealer);
    else reset();
  }, [initialDealer, open]);

  useEffect(() => {
    if (!profileImageFile) {
      setProfileImagePreview(initialDealer?.profile_image_url ?? null);
      return;
    }

    const previewUrl = URL.createObjectURL(profileImageFile);
    setProfileImagePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [initialDealer?.profile_image_url, profileImageFile]);

  const selectProfileImage = (file: File | null) => {
    if (!file) {
      setProfileImageFile(null);
      return;
    }
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file for the profile photo");
      setProfileImageFile(null);
      setProfileInputKey((value) => value + 1);
      return;
    }
    if (file.size > MAX_PROFILE_IMAGE_BYTES) {
      toast.error("Profile photo must be 5 MB or smaller");
      setProfileImageFile(null);
      setProfileInputKey((value) => value + 1);
      return;
    }
    setProfileImageFile(file);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const supplierName = companyName.trim();
    if (!supplierName) return toast.error("Company name is required");
    if (!phone.trim() && !email.trim()) return toast.error("Add a phone or email");

    const averageDelivery = toNullableNumber(averageDeliveryDays);
    const onTime = toNullableNumber(onTimePercent);
    if (averageDeliveryDays.trim() && averageDelivery === null) {
      return toast.error("Average delivery days must be a number");
    }
    if (averageDelivery !== null && averageDelivery < 0) {
      return toast.error("Average delivery days cannot be negative");
    }
    if (onTimePercent.trim() && onTime === null) {
      return toast.error("On-time percent must be a number");
    }
    if (onTime !== null && (onTime < 0 || onTime > 100)) {
      return toast.error("On-time percent must be between 0 and 100");
    }

    onSubmit({
      dealer_name: supplierName,
      company_name: supplierName,
      contact_person: contactPerson.trim() || null,
      phone: phone.trim() || null,
      whatsapp: whatsapp.trim() || null,
      email: email.trim() || null,
      address: address.trim() || null,
      gst_number: gst.trim() || null,
      website: website.trim() || null,
      categories_supplied: categories,
      notes: notes.trim() || null,
      payment_terms: initialDealer?.payment_terms ?? null,
      bank_details: serializePaymentDetails({
        methods: paymentMethods,
        upiId,
        upiName,
        accountName,
        accountNumber,
        ifscCode,
        branchName,
      }),
      is_active: initialDealer?.is_active ?? true,
      quality_rating: toNullableNumber(qualityRating),
      reliability_rating: toNullableNumber(reliabilityRating),
      average_delivery_days: averageDelivery,
      on_time_delivery_percent: onTime,
      supplier_priority: supplierPriority,
      preferred_supplier: preferredSupplier,
      profileImageFile,
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
      }}
    >
      <DialogContent className="max-h-[92vh] w-[calc(100vw-1rem)] max-w-4xl gap-0 overflow-hidden rounded-xl p-0">
        <DialogHeader className="border-b bg-background px-5 py-4 pr-12">
          <DialogTitle className="text-xl font-semibold">
            {isEditing ? "Edit supplier" : "Add supplier"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="flex min-h-0 flex-col">
          <div className="max-h-[calc(92vh-9rem)] overflow-y-auto scroll-smooth px-5 py-4">
            <div className="space-y-4">
              <DialogSection title="Basic Information">
                <div className="mb-4 flex flex-col gap-3 rounded-lg border bg-background p-3 shadow-sm sm:flex-row sm:items-center">
                  {profileImagePreview ? (
                    <img
                      src={profileImagePreview}
                      alt=""
                      className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-accent/20"
                    />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent/75 via-accent to-amber-500 text-lg font-semibold text-white shadow-sm">
                      {getDealerInitials(companyName || initialDealer?.dealer_name || "Supplier")}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <Label className="text-sm font-semibold">Profile photo</Label>
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                      <Input
                        key={profileInputKey}
                        type="file"
                        accept="image/*"
                        className="h-10 rounded-lg bg-background"
                        onChange={(event) => selectProfileImage(event.target.files?.[0] ?? null)}
                      />
                      {profileImageFile && (
                        <Badge variant="secondary" className="w-fit rounded-md">
                          {profileImageFile.name}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <Upload className="hidden h-5 w-5 shrink-0 text-muted-foreground sm:block" />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Company name">
                    <Input
                      required
                      value={companyName}
                      onChange={(event) => setCompanyName(event.target.value)}
                      placeholder="Company or supplier name"
                      className="h-10 rounded-lg bg-background"
                    />
                  </Field>
                  <Field label="Contact person">
                    <Input
                      value={contactPerson}
                      onChange={(event) => setContactPerson(event.target.value)}
                      placeholder="Primary contact"
                      className="h-10 rounded-lg bg-background"
                    />
                  </Field>
                  <Field label="Phone">
                    <Input
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      placeholder="+91..."
                      className="h-10 rounded-lg bg-background"
                    />
                  </Field>
                  <Field label="WhatsApp">
                    <Input
                      value={whatsapp}
                      onChange={(event) => setWhatsapp(event.target.value)}
                      placeholder="WhatsApp number"
                      className="h-10 rounded-lg bg-background"
                    />
                  </Field>
                  <Field label="Email" className="sm:col-span-2">
                    <Input
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="supplier@example.com"
                      className="h-10 rounded-lg bg-background"
                    />
                  </Field>
                </div>
              </DialogSection>

              <DialogSection title="Supplier Settings">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Priority">
                    <Select value={supplierPriority} onValueChange={setSupplierPriority}>
                      <SelectTrigger className="h-10 rounded-lg bg-background shadow-sm">
                        <SelectValue placeholder="Select priority" />
                      </SelectTrigger>
                      <SelectContent className="rounded-lg">
                        <SelectItem value="critical">Critical</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="standard">Standard</SelectItem>
                        <SelectItem value="backup">Backup</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                  <div className="flex min-h-10 items-center justify-between rounded-lg border bg-background px-3 py-2 shadow-sm">
                    <div>
                      <Label className="text-sm font-semibold">Preferred supplier</Label>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Mark this supplier for priority sourcing.
                      </p>
                    </div>
                    <Switch checked={preferredSupplier} onCheckedChange={setPreferredSupplier} />
                  </div>
                  <Field label="Category/tags" className="sm:col-span-2">
                    <SuppliesMultiSelect value={categories} onChange={setCategories} />
                  </Field>
                </div>
              </DialogSection>

              <DialogSection title="Performance">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Quality rating">
                    <RatingSelect value={qualityRating} onChange={setQualityRating} />
                  </Field>
                  <Field label="Reliability rating">
                    <RatingSelect value={reliabilityRating} onChange={setReliabilityRating} />
                  </Field>
                  <Field label="Avg delivery days">
                    <Input
                      inputMode="decimal"
                      value={averageDeliveryDays}
                      onChange={(event) => setAverageDeliveryDays(event.target.value)}
                      placeholder="Example: 4"
                      className="h-10 rounded-lg bg-background"
                    />
                  </Field>
                  <Field label="On-time %">
                    <Input
                      inputMode="decimal"
                      value={onTimePercent}
                      onChange={(event) => setOnTimePercent(event.target.value)}
                      placeholder="0 to 100"
                      className="h-10 rounded-lg bg-background"
                    />
                  </Field>
                </div>
              </DialogSection>

              <DialogSection title="Business Information">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="GST">
                    <Input
                      value={gst}
                      onChange={(event) => setGst(event.target.value)}
                      placeholder="GST number"
                      className="h-10 rounded-lg bg-background"
                    />
                  </Field>
                  <Field label="Website">
                    <Input
                      value={website}
                      onChange={(event) => setWebsite(event.target.value)}
                      placeholder="https://..."
                      className="h-10 rounded-lg bg-background"
                    />
                  </Field>
                  <Field label="Address" className="sm:col-span-2">
                    <Textarea
                      value={address}
                      onChange={(event) => setAddress(event.target.value)}
                      placeholder="Factory, warehouse, or office address"
                      rows={3}
                      className="rounded-lg bg-background"
                    />
                  </Field>
                </div>
              </DialogSection>

              <DialogSection title="Payment Information">
                <div className="space-y-4">
                  <Field label="Payment methods">
                    <PaymentMethodSelector value={paymentMethods} onChange={setPaymentMethods} />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="UPI">
                      <Input
                        value={upiId}
                        onChange={(event) => setUpiId(event.target.value)}
                        placeholder="name@bank"
                        className="h-10 rounded-lg bg-background"
                      />
                    </Field>
                    <Field label="UPI account name">
                      <Input
                        value={upiName}
                        onChange={(event) => setUpiName(event.target.value)}
                        placeholder="Registered UPI name"
                        className="h-10 rounded-lg bg-background"
                      />
                    </Field>
                    <Field label="Bank account name">
                      <Input
                        value={accountName}
                        onChange={(event) => setAccountName(event.target.value)}
                        placeholder="Account holder name"
                        className="h-10 rounded-lg bg-background"
                      />
                    </Field>
                    <Field label="Account number">
                      <Input
                        value={accountNumber}
                        onChange={(event) => setAccountNumber(event.target.value)}
                        placeholder="Bank account number"
                        className="h-10 rounded-lg bg-background"
                      />
                    </Field>
                    <Field label="IFSC">
                      <Input
                        value={ifscCode}
                        onChange={(event) => setIfscCode(event.target.value.toUpperCase())}
                        placeholder="IFSC code"
                        className="h-10 rounded-lg bg-background"
                      />
                    </Field>
                    <Field label="Branch">
                      <Input
                        value={branchName}
                        onChange={(event) => setBranchName(event.target.value)}
                        placeholder="Branch name"
                        className="h-10 rounded-lg bg-background"
                      />
                    </Field>
                  </div>
                </div>
              </DialogSection>

              <DialogSection title="Notes">
                <Field label="Supplier notes">
                  <Textarea
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Commercial terms, preferences, reminders, or context"
                    rows={4}
                    className="rounded-lg bg-background"
                  />
                </Field>
              </DialogSection>
            </div>
          </div>

          <DialogFooter className="sticky bottom-0 z-10 gap-2 border-t bg-background/95 px-5 py-3 backdrop-blur sm:justify-end sm:space-x-0">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setOpen(false)}
              className="rounded-lg"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-accent text-accent-foreground shadow-sm hover:opacity-95"
            >
              <WalletCards className="h-4 w-4" /> {saving ? "Saving..." : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DialogSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border bg-muted/20 p-4 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3 border-b pb-3">
        <h3 className="text-base font-semibold text-foreground">{title}</h3>
      </div>
      {children}
    </section>
  );
}

function getDealerInitials(value: string) {
  const words = value.trim().split(/\s+/).filter(Boolean);
  const initials = words.slice(0, 2).map((word) => word[0]?.toUpperCase() ?? "");
  return initials.join("") || "NA";
}

function RatingSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-10 rounded-lg border-amber-200 bg-amber-50/50 text-foreground shadow-sm focus:ring-amber-400">
        <SelectValue placeholder="Select rating" />
      </SelectTrigger>
      <SelectContent className="rounded-lg">
        {RATING_OPTIONS.map((rating) => (
          <SelectItem key={rating} value={rating} className="rounded-md py-2">
            <span className="flex items-center gap-2">
              <span className="flex text-amber-500">
                {Array.from({ length: 5 }).map((_, index) => {
                  const active = index < Number(rating);
                  return (
                    <Star
                      key={index}
                      className={active ? "h-3.5 w-3.5" : "h-3.5 w-3.5 text-muted-foreground/30"}
                      fill={active ? "currentColor" : "none"}
                    />
                  );
                })}
              </span>
              <span>{rating === "0" ? "Not rated" : `${rating}/5`}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function SuppliesMultiSelect({
  value,
  onChange,
}: {
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const searchNeedle = search.trim().toLowerCase();
  const options = uniqueSupplyValues([...COMMON_SUPPLY_OPTIONS, ...value]);
  const filteredOptions = options.filter((option) => option.toLowerCase().includes(searchNeedle));
  const customValue = normalizeSupplyLabel(search);
  const canAddCustom =
    customValue.length > 0 &&
    !options.some((option) => option.toLowerCase() === customValue.toLowerCase());

  const toggleSupply = (item: string) => {
    const exists = value.some((selected) => selected.toLowerCase() === item.toLowerCase());
    onChange(
      exists
        ? value.filter((selected) => selected.toLowerCase() !== item.toLowerCase())
        : uniqueSupplyValues([...value, item]),
    );
  };

  const removeSupply = (item: string) => {
    onChange(value.filter((selected) => selected.toLowerCase() !== item.toLowerCase()));
  };

  const addCustom = () => {
    if (!canAddCustom) return;
    onChange(uniqueSupplyValues([...value, customValue]));
    setSearch("");
  };

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="h-10 w-full justify-between rounded-lg bg-background px-3 font-normal"
          >
            <span className="truncate">
              {value.length > 0 ? `${value.length} selected` : "Select supplies"}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-(--radix-popover-trigger-width) p-2" align="start">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              addCustom();
            }}
            placeholder="Search or add category"
            className="mb-2 h-9"
          />
          <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
            {filteredOptions.map((option) => {
              const selected = value.some((item) => item.toLowerCase() === option.toLowerCase());
              return (
                <button
                  key={option}
                  type="button"
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted"
                  onClick={() => toggleSupply(option)}
                >
                  <Check className={`h-4 w-4 ${selected ? "opacity-100" : "opacity-0"}`} />
                  <span className="truncate">{option}</span>
                </button>
              );
            })}
            {filteredOptions.length === 0 && (
              <div className="px-2 py-4 text-center text-sm text-muted-foreground">
                No category found
              </div>
            )}
          </div>
          {canAddCustom && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2 w-full justify-start"
              onClick={addCustom}
            >
              <Plus className="h-4 w-4" /> Add {customValue}
            </Button>
          )}
        </PopoverContent>
      </Popover>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((tag) => (
            <Badge key={tag} variant="secondary" className="gap-1 rounded-md pr-1">
              {tag}
              <button
                type="button"
                aria-label={`Remove ${tag}`}
                className="rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
                onClick={() => removeSupply(tag)}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

function PaymentMethodSelector({
  value,
  onChange,
}: {
  value: PaymentMethod[];
  onChange: (value: PaymentMethod[]) => void;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
      {PAYMENT_METHODS.map((method) => {
        const checked = value.includes(method);
        return (
          <label
            key={method}
            className="flex cursor-pointer items-center gap-2 rounded-lg border bg-background px-3 py-2 text-sm font-medium"
          >
            <Checkbox
              checked={checked}
              onCheckedChange={(nextChecked) =>
                onChange(toggleValue(value, method, nextChecked === true))
              }
            />
            <span className="truncate">{method}</span>
          </label>
        );
      })}
    </div>
  );
}

function toggleValue<T extends string>(values: T[], item: T, checked: boolean) {
  if (checked) return Array.from(new Set([...values, item]));
  return values.filter((value) => value !== item);
}

function uniqueSupplyValues(values: readonly string[]) {
  const seen = new Set<string>();
  return values
    .map(normalizeSupplyLabel)
    .filter(Boolean)
    .filter((item) => {
      const key = item.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function normalizeSupplyLabel(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

function serializePaymentDetails({
  methods,
  upiId,
  upiName,
  accountName,
  accountNumber,
  ifscCode,
  branchName,
}: {
  methods: PaymentMethod[];
  upiId: string;
  upiName: string;
  accountName: string;
  accountNumber: string;
  ifscCode: string;
  branchName: string;
}) {
  const hasUpi = Boolean(upiId.trim() || upiName.trim());
  const hasBank = Boolean(
    accountName.trim() || accountNumber.trim() || ifscCode.trim() || branchName.trim(),
  );
  const effectiveMethods = Array.from(
    new Set<PaymentMethod>([
      ...methods,
      ...(hasUpi ? (["UPI"] as PaymentMethod[]) : []),
      ...(hasBank ? (["Bank Transfer"] as PaymentMethod[]) : []),
    ]),
  );
  const lines: string[] = [];
  if (effectiveMethods.length > 0) lines.push(`Payment methods: ${effectiveMethods.join(", ")}`);
  if (effectiveMethods.includes("UPI")) {
    pushPaymentLine(lines, "UPI ID", upiId);
    pushPaymentLine(lines, "UPI Name", upiName);
  }
  if (effectiveMethods.includes("Bank Transfer")) {
    pushPaymentLine(lines, "Account Name", accountName);
    pushPaymentLine(lines, "Account Number", accountNumber);
    pushPaymentLine(lines, "IFSC Code", ifscCode);
    pushPaymentLine(lines, "Branch Name", branchName);
  }
  return lines.length > 0 ? lines.join("\n") : null;
}

function parsePaymentDetails(details: string | null) {
  const parsed = {
    methods: [] as PaymentMethod[],
    upiId: "",
    upiName: "",
    accountName: "",
    accountNumber: "",
    ifscCode: "",
    branchName: "",
  };
  if (!details) return parsed;

  const methods = new Set<PaymentMethod>();
  details.split("\n").forEach((line) => {
    const match = line.match(/^([^:]+):\s*(.*)$/);
    if (!match) return;

    const label = match[1].trim().toLowerCase();
    const value = match[2].trim();

    if (label === "payment methods") {
      value
        .split(",")
        .map((method) => method.trim().toLowerCase())
        .forEach((method) => {
          const matched = PAYMENT_METHODS.find((option) => option.toLowerCase() === method);
          if (matched) methods.add(matched);
        });
      return;
    }

    if (label === "upi id") parsed.upiId = value;
    if (label === "upi name") parsed.upiName = value;
    if (label === "account name") parsed.accountName = value;
    if (label === "account number") parsed.accountNumber = value;
    if (label === "ifsc code") parsed.ifscCode = value;
    if (label === "branch name") parsed.branchName = value;
  });

  if (parsed.upiId || parsed.upiName) methods.add("UPI");
  if (parsed.accountName || parsed.accountNumber || parsed.ifscCode || parsed.branchName) {
    methods.add("Bank Transfer");
  }

  parsed.methods = PAYMENT_METHODS.filter((method) => methods.has(method));
  return parsed;
}

function pushPaymentLine(lines: string[], label: string, value: string) {
  const cleanValue = value.trim();
  if (cleanValue) lines.push(`${label}: ${cleanValue}`);
}

function DeleteDealerDialog({
  dealer,
  deleting,
  onOpenChange,
  onConfirm,
}: {
  dealer: Dealer | null;
  deleting: boolean;
  onOpenChange: (value: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={Boolean(dealer)} onOpenChange={onOpenChange}>
      <AlertDialogContent className="rounded-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete supplier {dealer?.dealer_name}?</AlertDialogTitle>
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

function StatChip({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Building2;
  label: string;
  value: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-lg border bg-card px-3 py-2 shadow-sm">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-secondary text-primary">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="truncate text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-base font-semibold">{value}</p>
      </div>
    </div>
  );
}

function Cell({
  icon: Icon,
  primary,
  secondary,
  detail,
}: {
  icon?: typeof Building2;
  primary: string;
  secondary?: string | null;
  detail?: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      {Icon && <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />}
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{primary}</p>
        {secondary && <p className="mt-0.5 truncate text-xs text-muted-foreground">{secondary}</p>}
        {detail && (
          <p className="mt-1 truncate text-xs text-muted-foreground/90">
            <span className="font-medium text-muted-foreground">Notes: </span>
            {detail}
          </p>
        )}
      </div>
    </div>
  );
}

function DealerStarRating({
  quality,
  reliability,
}: {
  quality: number | null;
  reliability: number | null;
}) {
  const hasQuality = quality !== null && quality !== undefined;
  const filledStars = hasQuality ? Math.max(0, Math.min(5, Math.round(Number(quality)))) : 0;

  return (
    <div className="min-w-0">
      {hasQuality ? (
        <div
          className="flex items-center gap-0.5 text-amber-500"
          aria-label={`Quality ${formatRating(quality)}`}
        >
          {Array.from({ length: 5 }).map((_, index) => {
            const filled = index < filledStars;
            return (
              <Star
                key={index}
                className={filled ? "h-3.5 w-3.5" : "h-3.5 w-3.5 text-muted-foreground/35"}
                fill={filled ? "currentColor" : "none"}
              />
            );
          })}
        </div>
      ) : (
        <p className="text-sm font-medium text-muted-foreground">No rating</p>
      )}
      <p className="mt-1 truncate text-xs text-muted-foreground">
        Reliability{" "}
        {reliability !== null && reliability !== undefined
          ? formatRating(reliability)
          : "No rating"}
      </p>
    </div>
  );
}

function latestNotePreview(notes: string | null) {
  const firstNote = splitDealerNotes(notes)[0]?.text?.trim();
  if (!firstNote) return "No notes";
  return truncateText(firstNote.replace(/\s+/g, " "), 72);
}

function splitDealerNotes(notes: string | null) {
  return (notes ?? "")
    .split(/\n{2,}/)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const match = entry.match(/^(\d{4}-\d{2}-\d{2}T[^\s]+)\s+\u2022\s+([\s\S]*)$/);
      return {
        timestamp: match?.[1] ?? null,
        text: match?.[2] ?? entry,
      };
    });
}

function truncateText(value: string, maxLength: number) {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 3).trimEnd()}...`;
}

function StateCard({ title, description }: { title: string; description: string }) {
  return (
    <Card className="rounded-lg border-dashed bg-card/90 shadow-sm">
      <CardContent className="py-14 text-center">
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-secondary text-primary">
          <Tags className="h-5 w-5" />
        </div>
        <p className="text-lg font-semibold">{title}</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}

function toNullableNumber(value: string) {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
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

function formatDateOnly(value: string) {
  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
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
    g: "gram",
    gm: "gram",
    gram: "gram",
    grams: "gram",
  };
  if (!normalized || /^\d+(\.\d+)?$/.test(normalized)) return "unit";
  return unitMap[normalized] ?? normalized;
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
