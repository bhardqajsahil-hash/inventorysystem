import type { DealerPricingRow } from "@/lib/dealer-pricing";

const DEV_ONLY_THIMBLE_ROWS: Omit<DealerPricingRow, "dealer_id">[] = [
  {
    id: "local-preview-thimble-5mm",
    created_at: "2026-05-14T00:00:00.000Z",
    updated_at: "2026-05-14T00:00:00.000Z",
    category: "Thimble",
    product_type: "Standard Thimble",
    item: "Standard Thimble",
    variant: "Matte Black • SS304 • Nickel • 5mm Rope • Matte • N/A",
    color: "Matte Black",
    material: "SS304",
    finish: "Nickel",
    size: "5mm Rope",
    size_id: null,
    size_od: null,
    diameter: null,
    thickness: "N/A",
    hook_type: null,
    surface_type: "Matte",
    price: 3.5,
    unit: "Per Piece",
    minimum_order_quantity: 100,
    date_added: "2026-05-14",
    notes: "Local preview only. This row is not saved to Supabase.",
    inventory_id: null,
    variant_id: null,
    is_mock: true,
  },
];

export function withDealerPricingMockRows(dealerId: string, rows: DealerPricingRow[]) {
  if (!import.meta.env.DEV || !dealerId) return rows;

  const existingMockIds = new Set(rows.map((row) => row.id));
  const mockRows = DEV_ONLY_THIMBLE_ROWS.filter((row) => !existingMockIds.has(row.id)).map(
    (row) => ({ ...row, dealer_id: dealerId }),
  );

  return [...mockRows, ...rows];
}
