export const PRICING_CATEGORY_OPTIONS = ["Rope", "Keyrings", "Snap Hook", "Thimble"] as const;

export type PricingCategory = (typeof PRICING_CATEGORY_OPTIONS)[number];

export type DealerPricingRow = {
  id: string;
  created_at: string;
  updated_at: string;
  dealer_id: string;
  category?: string | null;
  product_type?: string | null;
  item: string;
  variant: string | null;
  color?: string | null;
  material?: string | null;
  finish?: string | null;
  size?: string | null;
  size_id?: string | null;
  size_od?: string | null;
  diameter: string | null;
  thickness?: string | null;
  hook_type?: string | null;
  surface_type?: string | null;
  price: number;
  unit: string;
  minimum_order_quantity: number | null;
  date_added: string;
  notes: string | null;
  inventory_id: string | null;
  variant_id: string | null;
  is_mock?: boolean;
};

export type DealerPricingPayload = {
  category: PricingCategory;
  product_type: string | null;
  inventory_id: string | null;
  variant_id: string | null;
  item: string;
  variant: string | null;
  color: string | null;
  material: string | null;
  finish: string | null;
  size: string | null;
  size_id: string | null;
  size_od: string | null;
  diameter: string | null;
  thickness: string | null;
  hook_type: string | null;
  surface_type: string | null;
  price: number;
  unit: string;
  minimum_order_quantity: number | null;
  date_added: string;
  notes: string | null;
};

export const PRICING_CATEGORY_CONFIGS = {
  Rope: {
    label: "Rope",
    tableDetailLabel: "Color / Material / Diameter",
    colors: [
      "White",
      "Beige",
      "Khaki",
      "Light Blue",
      "Turquoise",
      "Dark Blue",
      "Grey",
      "Yellow",
      "Orange",
      "Mint",
      "Red",
      "Pink",
      "Hot Pink",
      "Purple",
      "Light Orange",
      "Black",
      "Fluorescent Green",
      "Parrot Green",
      "Green",
      "Burgundy",
      "Olive Green",
      "Olive Green Camo",
      "Brown Camo",
      "White Camo",
      "Blue Camo",
      "Dark Orange",
      "Sherbet",
      "Pink Camo",
    ],
    materials: [
      "Nylon",
      "Polyester",
      "Cotton",
      "Paracord",
      "Kevlar",
      "Polypropylene",
      "Elastic",
      "Reflective",
      "Mixed",
      "Other",
    ],
    diameters: ["1.8mm", "4mm"],
  },
  Keyrings: {
    label: "Keyrings",
    tableDetailLabel: "Material / Finish / ID-OD Size",
    productTypes: [
      "Split Keyring",
      "Flat Keyring",
      "Heavy Duty Keyring",
      "Wire Keyring",
      "Custom Keyring",
    ],
    idSizes: ["22mm ID", "25mm ID", "28mm ID", "30mm ID", "Custom Size"],
    odSizes: ["25mm OD", "28mm OD", "32mm OD", "35mm OD", "Custom Size"],
    materials: ["Iron", "Stainless Steel", "Mild Steel", "Brass", "Zinc Alloy"],
    finishes: [
      "Nickel",
      "Matte Black",
      "Chrome",
      "Gold",
      "Antique Brass",
      "Powder Coated",
      "Rose Gold",
    ],
    colors: ["Silver", "Black", "Gold", "Gunmetal", "Rose Gold", "Custom Color"],
    thicknesses: ["2mm", "2.5mm", "3mm", "4mm"],
    units: ["Per Piece", "Per 100 Pieces", "Per Kg"],
  },
  "Snap Hook": {
    label: "Snap Hook",
    tableDetailLabel: "Size / Material / Hook Type",
    productTypes: [
      "Standard Snap Hook",
      "Heavy Snap Hook",
      "Mini Snap Hook",
      "Swivel Snap Hook",
      "Trigger Hook",
      "D Shape Snap Hook",
    ],
    sizes: ["5cm", "7cm", "Custom Size"],
    colors: ["Silver", "Black", "Gold", "Rose Gold", "Gunmetal", "Rainbow", "Custom Color"],
    materials: ["Iron", "Stainless Steel", "Zinc Alloy", "Brass", "Aluminium"],
    finishes: ["Nickel", "Matte Black", "Chrome", "Gold Finish", "Powder Coated"],
    hookTypes: ["Swivel", "Fixed", "Trigger", "Spring Hook"],
    units: ["Per Piece", "Per 100 Pieces", "Per Box"],
  },
  Thimble: {
    label: "Thimble",
    tableDetailLabel: "Material / Finish / Rope Size",
    productTypes: [
      "Standard Thimble",
      "Heavy Duty Thimble",
      "Stainless Steel Thimble",
      "Mini Thimble",
    ],
    sizes: ["4mm Paracord", "5mm Paracord", "6mm Rope", "Custom Size"],
    colors: [
      "Silver",
      "Matte Black",
      "Gloss Black",
      "Gunmetal",
      "Gold",
      "Antique Brass",
      "Rose Gold",
      "Copper",
    ],
    materials: ["SS304", "SS316", "Iron", "Zinc Alloy", "Brass", "Aluminum", "Mild Steel"],
    finishes: ["Nickel", "Powder Coated", "Chrome", "Electroplated"],
    surfaceTypes: ["Gloss", "Matte", "Satin"],
    units: ["Per Piece", "Per Pack"],
  },
} as const;

export function isPricingCategory(value: string | null | undefined): value is PricingCategory {
  return PRICING_CATEGORY_OPTIONS.includes(value as PricingCategory);
}

export function getPricingCategoryConfig(category: string | null | undefined) {
  return isPricingCategory(category) ? PRICING_CATEGORY_CONFIGS[category] : null;
}
