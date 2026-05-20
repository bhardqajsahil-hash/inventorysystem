import { supabase } from "@/integrations/supabase/client";
import { getCurrentUserId } from "@/lib/auth";
import { buildVariantName, cleanNullable } from "@/lib/supabase-compat";

export type StockFields = {
  category: string;
  product_type: string;
  quantity: number | null;
  size: string | null;
  color: string | null;
  material: string | null;
  unit: string;
  supplier_name?: string | null;
  sku?: string | null;
};

type InventoryRow = {
  id: string;
  total_stock: number | null;
};

type VariantRow = {
  id: string;
  stock: number | null;
};

const same = (a: string | null | undefined, b: string | null | undefined) =>
  (cleanNullable(a) ?? "") === (cleanNullable(b) ?? "");

function logInventory(message: string, details?: unknown) {
  console.info(`[inventory-sync] ${message}`, details ?? "");
}

function logInventoryError(message: string, error: unknown, details?: unknown) {
  console.error(`[inventory-sync] ${message}`, { error, details });
}

export function stockIdentityChanged(previous: StockFields | null, next: StockFields | null) {
  if (!previous || !next) return previous !== next;
  return (
    previous.category !== next.category ||
    previous.product_type !== next.product_type ||
    !same(previous.size, next.size) ||
    !same(previous.color, next.color) ||
    !same(previous.material, next.material)
  );
}

export function stockQuantity(stock: StockFields | null) {
  return Number(stock?.quantity || 0);
}

export function expenseToStock(expense: StockFields): StockFields | null {
  const quantity = stockQuantity(expense);
  if (quantity <= 0) return null;
  return {
    category: expense.category,
    product_type: expense.product_type,
    quantity,
    size: cleanNullable(expense.size),
    color: cleanNullable(expense.color),
    material: cleanNullable(expense.material),
    unit: expense.unit || "pcs",
    supplier_name: cleanNullable(expense.supplier_name),
    sku: cleanNullable(expense.sku),
  };
}

async function findOrCreateInventory(stock: StockFields) {
  logInventory("find inventory", { category: stock.category, product_type: stock.product_type });
  const { data: existing, error: readError } = await supabase
    .from("inventory")
    .select("id, total_stock")
    .eq("category", stock.category)
    .eq("product_name", stock.product_type)
    .limit(1);
  if (readError) {
    logInventoryError("inventory select failed", readError, stock);
    throw readError;
  }
  if (existing?.[0]) {
    return existing[0] as InventoryRow;
  }

  logInventory("create inventory", stock);
  const userId = await getCurrentUserId();
  const { data, error } = await supabase
    .from("inventory")
    .insert({
      category: stock.category,
      product_name: stock.product_type,
      total_stock: 0,
      created_by: userId,
    })
    .select("id, total_stock")
    .single();
  if (error?.code === "23505") return findOrCreateInventory(stock);
  if (error) {
    logInventoryError("inventory insert failed", error, stock);
    throw error;
  }
  return data as InventoryRow;
}

async function findVariant(inventoryId: string, stock: StockFields) {
  logInventory("find inventory variant", { inventoryId, stock });
  const query = supabase
    .from("inventory_variants")
    .select("id, stock")
    .eq("inventory_id", inventoryId)
    .eq("variant_name", buildVariantName(stock));

  const { data, error } = await query.limit(1);
  if (error) {
    logInventoryError("inventory variant select failed", error, { inventoryId, stock });
    throw error;
  }
  return (data?.[0] as VariantRow | undefined) ?? null;
}

async function recalcInventoryTotal(inventoryId: string) {
  logInventory("recalculate inventory total", { inventoryId });
  const { data, error } = await supabase
    .from("inventory_variants")
    .select("stock")
    .eq("inventory_id", inventoryId);
  if (error) {
    logInventoryError("inventory variant total select failed", error, { inventoryId });
    throw error;
  }

  const rows = data ?? [];
  const quantity = rows.reduce((sum, row) => sum + Number(row.stock || 0), 0);
  const { error: updateError } = await supabase
    .from("inventory")
    .update({ total_stock: quantity })
    .eq("id", inventoryId);
  if (updateError) {
    logInventoryError("inventory total update failed", updateError, { inventoryId, quantity });
    throw updateError;
  }
}

export async function applyInventoryDelta(stock: StockFields | null, delta: number) {
  if (!stock || !Number.isFinite(delta) || delta === 0) return null;

  const inventory = await findOrCreateInventory(stock);
  const variant = await findVariant(inventory.id, stock);

  if (variant) {
    const nextQuantity = Math.max(0, Number(variant.stock || 0) + delta);
    logInventory("update inventory variant quantity", {
      inventory_id: inventory.id,
      inventory_variant_id: variant.id,
      delta,
      nextQuantity,
    });
    const { error } = await supabase
      .from("inventory_variants")
      .update({
        stock: nextQuantity,
        variant_name: buildVariantName(stock),
        sku: cleanNullable(stock.sku),
      })
      .eq("id", variant.id);
    if (error) {
      logInventoryError("inventory variant update failed", error, { stock, delta });
      throw error;
    }
    await recalcInventoryTotal(inventory.id);
    return { inventory_id: inventory.id, inventory_variant_id: variant.id };
  }

  if (delta < 0) {
    await recalcInventoryTotal(inventory.id);
    return { inventory_id: inventory.id, inventory_variant_id: null };
  }

  logInventory("create inventory variant", { inventory_id: inventory.id, stock, delta });
  const { data, error } = await supabase
    .from("inventory_variants")
    .insert({
      inventory_id: inventory.id,
      variant_name: buildVariantName(stock),
      stock: delta,
      sku: cleanNullable(stock.sku),
    })
    .select("id")
    .single();
  if (error?.code === "23505") return applyInventoryDelta(stock, delta);
  if (error) {
    logInventoryError("inventory variant insert failed", error, { stock, delta });
    throw error;
  }

  await recalcInventoryTotal(inventory.id);
  return { inventory_id: inventory.id, inventory_variant_id: data.id };
}

export async function syncInventoryChange(previous: StockFields | null, next: StockFields | null) {
  const oldStock = previous ? expenseToStock(previous) : null;
  const newStock = next ? expenseToStock(next) : null;

  if (oldStock && newStock && !stockIdentityChanged(oldStock, newStock)) {
    const delta = stockQuantity(newStock) - stockQuantity(oldStock);
    return applyInventoryDelta(newStock, delta);
  }

  if (oldStock) await applyInventoryDelta(oldStock, -stockQuantity(oldStock));
  if (newStock) return applyInventoryDelta(newStock, stockQuantity(newStock));
  return null;
}

export async function syncInventoryVariants(
  previous: StockFields[] | null,
  next: StockFields[] | null,
) {
  const previousStocks = (previous ?? []).map(expenseToStock).filter(Boolean) as StockFields[];
  const nextStocks = (next ?? []).map(expenseToStock);

  for (const stock of previousStocks) {
    await applyInventoryDelta(stock, -stockQuantity(stock));
  }

  const refs = [];
  for (const stock of nextStocks) {
    refs.push(stock ? await applyInventoryDelta(stock, stockQuantity(stock)) : null);
  }

  return refs;
}
