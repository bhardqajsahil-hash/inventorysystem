type JsonRecord = Record<string, unknown>;

const EXPENSE_META_PREFIX = "[[nausikhiye-expense-meta]]";
const DEALER_META_PREFIX = "[[nausikhiye-dealer-meta]]";

export type ExpenseVariantMeta = {
  color: string | null;
  size: string | null;
  quantity: number | null;
  unit: string | null;
};

export type ExpenseMeta = {
  product_type?: string | null;
  payment_method?: string | null;
  paid_by?: string | null;
  purchase_purpose?: string | null;
  vendor_source?: string | null;
  quantity?: number | null;
  unit?: string | null;
  color?: string | null;
  size?: string | null;
  material?: string | null;
  variants?: ExpenseVariantMeta[];
};

export type DealerMeta = {
  company_name?: string | null;
  whatsapp?: string | null;
  gst_number?: string | null;
  website?: string | null;
  categories_supplied?: string[];
  payment_terms?: string | null;
  bank_details?: string | null;
  is_active?: boolean;
  quality_rating?: number | null;
  reliability_rating?: number | null;
  average_delivery_days?: number | null;
  on_time_delivery_percent?: number | null;
  supplier_priority?: string | null;
  last_order_date?: string | null;
  total_orders?: number | null;
  total_amount_spent?: number | null;
  preferred_supplier?: boolean;
  profile_image_url?: string | null;
  attachments?: JsonRecord[];
  pricing?: JsonRecord[];
  issues?: JsonRecord[];
};

export function cleanNullable(value: string | null | undefined) {
  return value?.trim() || null;
}

export function buildVariantName(input: {
  color?: string | null;
  size?: string | null;
  material?: string | null;
}) {
  const parts = [input.color, input.size, input.material]
    .map((value) => value?.trim())
    .filter(Boolean);
  return parts.join(" / ") || "Default variant";
}

export function parseVariantName(variantName: string | null | undefined) {
  const parts = (variantName || "")
    .split("/")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0 || parts[0]?.toLowerCase() === "default variant") {
    return { color: null, size: null, material: null };
  }
  return {
    color: parts[0] ?? null,
    size: parts[1] ?? null,
    material: parts.slice(2).join(" / ") || null,
  };
}

export function fileNameFromPublicUrl(url: string | null | undefined) {
  if (!url) return null;
  const cleanUrl = url.split("?")[0] ?? url;
  const last = cleanUrl.split("/").pop();
  return last ? decodeURIComponent(last) : null;
}

export function storagePathFromPublicUrl(url: string | null | undefined, bucket: string) {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const index = url.indexOf(marker);
  if (index === -1) return null;
  return decodeURIComponent(url.slice(index + marker.length).split("?")[0] ?? "");
}

export function friendlyErrorMessage(error: unknown, fallback = "Something went wrong") {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error && "message" in error
        ? String((error as { message?: unknown }).message)
        : "";
  const normalized = message.toLowerCase();

  if (
    normalized.includes("row-level security") ||
    normalized.includes("permission denied") ||
    normalized.includes("not authorized")
  ) {
    return "You do not have permission to perform this action. Check your login and Supabase RLS profile setup.";
  }
  if (
    normalized.includes("jwt") ||
    normalized.includes("session") ||
    normalized.includes("refresh token")
  ) {
    return "Your session is no longer valid. Sign in again.";
  }
  if (normalized.includes("violates foreign key constraint")) {
    return "This record is missing a required related row. Check the linked user, dealer, inventory, or variant.";
  }
  if (normalized.includes("failed to fetch") || normalized.includes("network")) {
    return "Network request failed. Check your connection and try again.";
  }
  if (normalized.includes("storage") || normalized.includes("bucket")) {
    return "File storage failed. Check the expense-files bucket and storage policies.";
  }

  return message || fallback;
}

export function splitExpenseNotes(notes: string | null | undefined) {
  return splitNotesWithMeta<ExpenseMeta>(notes, EXPENSE_META_PREFIX);
}

export function buildExpenseNotes(notes: string | null | undefined, meta: ExpenseMeta) {
  return buildNotesWithMeta(notes, EXPENSE_META_PREFIX, compactRecord(meta));
}

export function splitDealerNotes(notes: string | null | undefined) {
  return splitNotesWithMeta<DealerMeta>(notes, DEALER_META_PREFIX);
}

export function buildDealerNotes(notes: string | null | undefined, meta: DealerMeta) {
  return buildNotesWithMeta(notes, DEALER_META_PREFIX, compactRecord(meta));
}

function splitNotesWithMeta<T extends JsonRecord>(
  notes: string | null | undefined,
  prefix: string,
) {
  const value = notes ?? "";
  if (!value.startsWith(prefix)) return { meta: {} as T, notes: value };

  const firstLineEnd = value.indexOf("\n");
  const metaLine =
    firstLineEnd === -1 ? value.slice(prefix.length) : value.slice(prefix.length, firstLineEnd);
  const rest = firstLineEnd === -1 ? "" : value.slice(firstLineEnd + 1).replace(/^\n/, "");

  try {
    return { meta: JSON.parse(metaLine) as T, notes: rest };
  } catch {
    return { meta: {} as T, notes: value };
  }
}

function buildNotesWithMeta(notes: string | null | undefined, prefix: string, meta: JsonRecord) {
  const body = notes?.trim() ?? "";
  const metaLine = `${prefix}${JSON.stringify(meta)}`;
  return body ? `${metaLine}\n\n${body}` : metaLine;
}

function compactRecord<T extends JsonRecord>(record: T): JsonRecord {
  return Object.fromEntries(
    Object.entries(record).filter(([, value]) => {
      if (value === undefined || value === null || value === "") return false;
      if (Array.isArray(value) && value.length === 0) return false;
      return true;
    }),
  );
}
