import { getDealerProfileMockImageUrl } from "@/mock/dealerProfileMock";

const LOCAL_DEALER_MOCK_ID = "local-preview-dealer";

export function getLocalDealerMockRecord(dealerId: string) {
  if (!import.meta.env.DEV || dealerId !== LOCAL_DEALER_MOCK_ID) return null;

  const dealerName = "Local Preview Hardware";
  return {
    id: LOCAL_DEALER_MOCK_ID,
    dealer_id: LOCAL_DEALER_MOCK_ID,
    dealer_name: dealerName,
    company_name: dealerName,
    contact_person: "Preview Supplier",
    phone: "+91 90000 00000",
    whatsapp: "+91 90000 00000",
    email: "preview@example.local",
    address: "Local development preview",
    gst_number: null,
    website: null,
    categories_supplied: ["Thimble", "Rope", "Hardware"],
    notes: "Local development preview only. Not saved to Supabase.",
    payment_terms: null,
    bank_details: null,
    is_active: true,
    created_at: "2026-05-14T00:00:00.000Z",
    quality_rating: 4,
    reliability_rating: 4,
    average_delivery_days: 3,
    on_time_delivery_percent: 95,
    supplier_priority: "standard",
    last_order_date: null,
    total_orders: 0,
    total_amount_spent: 0,
    preferred_supplier: false,
    profile_image_url: getDealerProfileMockImageUrl(LOCAL_DEALER_MOCK_ID, dealerName),
  };
}

export function withLocalDealerMockRows<T extends { id: string }>(dealers: T[]) {
  if (!import.meta.env.DEV || dealers.length > 0) return dealers;

  const mockDealer = getLocalDealerMockRecord(LOCAL_DEALER_MOCK_ID);
  return mockDealer ? ([mockDealer] as unknown as T[]) : dealers;
}
