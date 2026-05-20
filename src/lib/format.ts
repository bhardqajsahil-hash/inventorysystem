// Shared helpers
export const INR = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n || 0);

export const fmtDate = (s: string) =>
  new Date(s).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export const EXPENSE_CATEGORIES = [
  "Raw Material",
  "Packaging",
  "Tools",
  "Equipment",
  "Marketing",
  "Shipping",
  "Office Expense",
  "Employee Expense",
  "Sample Purchase",
  "Bulk Purchase",
  "Accessories",
  "Manufacturing",
  "Photography/Content",
  "Miscellaneous",
];

export const PRODUCT_TYPES_BY_CATEGORY: Record<string, string[]> = {
  "Raw Material": [
    "Rope",
    "Ring",
    "Hook",
    "Buckle",
    "Clip",
    "Metal Accessory",
    "Beads",
    "Thread",
    "Fabric",
  ],
  Packaging: ["Jute Bag", "Plastic Bag", "Welcome Card", "Brand Tag"],
  Tools: ["Cutter", "Heat Gun", "Pliers", "Measuring Tool", "Sewing Tool"],
  Equipment: ["Equipment"],
  Marketing: ["Ad Spend", "Content", "Photography"],
  Shipping: ["Shipping"],
  "Office Expense": ["Office Supply"],
  "Employee Expense": ["Employee Expense"],
  "Sample Purchase": ["Rope", "Ring", "Hook", "Sample"],
  "Bulk Purchase": ["Rope", "Ring", "Hook", "Bulk Item"],
  Accessories: ["Ring", "Hook", "Buckle", "Clip", "Metal Accessory", "Beads"],
  Manufacturing: ["Manufacturing"],
  "Photography/Content": ["Photography", "Content"],
  Miscellaneous: ["Other"],
};

export const PRODUCT_TYPES = Array.from(new Set(Object.values(PRODUCT_TYPES_BY_CATEGORY).flat()));
export const PAYMENT_METHODS = ["Cash", "UPI", "Bank Transfer", "Credit Card", "Company Account"];
export const PURCHASE_PURPOSES = ["Sample", "Bulk Stock", "Client Order", "Inventory Refill"];
export const PAID_BY = ["Siddharth", "Ananay", "Company"];
export const SOURCES = ["Flipkart", "Amazon", "Meesho", "Local Store", "Wholesale", "Other"];
export const ROPE_MATERIALS = ["Nylon", "Polyester", "Cotton", "Paracord", "Other"];
export const ROPE_THICKNESS = ["2mm", "4mm", "5mm", "7mm"];
export const LENGTH_UNITS = ["Meter", "Feet", "Roll"];
export const RING_MATERIALS = ["Metal", "Steel", "Brass", "Plastic", "Other"];
export const RING_SIZES = ["Small", "Medium", "Large", "20mm", "25mm", "30mm"];
export const PACKAGING_TYPES = ["Jute Bag", "Plastic Bag", "Welcome Card", "Brand Tag"];

// Inventory taxonomy
export const INVENTORY_CATEGORIES = [
  "Rope",
  "Ring",
  "Hook",
  "Buckle",
  "Clip",
  "Metal Accessory",
  "Beads",
  "Thread",
  "Fabric",
  "Packaging",
  "Bracelet",
] as const;
export type InventoryCategory = (typeof INVENTORY_CATEGORIES)[number];

export const SIZES_BY_CATEGORY: Record<InventoryCategory, string[]> = {
  Rope: ROPE_THICKNESS,
  Ring: RING_SIZES,
  Hook: ["Small", "Medium", "Large"],
  Buckle: ["Small", "Medium", "Large"],
  Clip: ["Small", "Medium", "Large"],
  "Metal Accessory": ["Small", "Medium", "Large"],
  Beads: ["Small", "Medium", "Large"],
  Thread: ["Spool", "Bundle"],
  Fabric: ["Meter", "Roll"],
  Packaging: PACKAGING_TYPES,
  Bracelet: ["6 inch", "7 inch", "8 inch", "9 inch", "10 inch"],
};

export const COLORS = [
  "Black",
  "White",
  "Red",
  "Blue",
  "Navy",
  "Green",
  "Olive",
  "Yellow",
  "Orange",
  "Purple",
  "Pink",
  "Brown",
  "Grey",
  "Camo",
  "Multi",
];

// Product types in expenses that flow into inventory
export const INVENTORY_PRODUCT_TYPES: Record<string, InventoryCategory> = {
  Rope: "Rope",
  Ring: "Ring",
  Hook: "Hook",
  Buckle: "Buckle",
  Clip: "Clip",
  "Metal Accessory": "Metal Accessory",
  Beads: "Beads",
  Thread: "Thread",
  Fabric: "Fabric",
  Packaging: "Packaging",
  "Jute Bag": "Packaging",
  "Plastic Bag": "Packaging",
  "Welcome Card": "Packaging",
  "Brand Tag": "Packaging",
  Bracelet: "Bracelet",
};
