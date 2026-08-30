export const AI_CATALOG_CURRENCY = "GHS" as const;

export const AI_OCCASIONS = [
  "wedding",
  "engagement",
  "graduation",
  "church",
  "funeral",
  "birthday",
  "date_night",
  "corporate_event",
  "interview",
  "beach",
  "vacation",
  "dinner",
  "party",
  "traditional_ceremony",
  "bridal_event",
  "casual_weekend",
] as const;

export type AiOccasion = (typeof AI_OCCASIONS)[number];

export const AI_ACCESSORY_TYPES = ["shoes", "bags", "accessories"] as const;
export type AiAccessoryType = (typeof AI_ACCESSORY_TYPES)[number];

export const AI_OUTFIT_SLOTS = ["main", "top", "bottom", "shoes", "bag", "accessory"] as const;
export type AiOutfitSlot = (typeof AI_OUTFIT_SLOTS)[number];

export const AI_FORMALITY_LEVELS = ["casual", "smart_casual", "semi_formal", "formal"] as const;
export type AiFormality = (typeof AI_FORMALITY_LEVELS)[number];

export const AI_COVERAGE_LEVELS = ["standard", "more_coverage", "modest"] as const;
export type AiCoverage = (typeof AI_COVERAGE_LEVELS)[number];

export interface AiCatalogImage {
  url: string;
  alt: string;
}

export interface AiCatalogCategory {
  id: string;
  name: string;
  slug: string;
}

export interface AiCatalogVariant {
  id: string;
  size: string | null;
  color: string | null;
  colorHex: string | null;
  swatchImageUrl: string | null;
  unitPrice: number;
  stock: number;
}

export interface AiCatalogPrice {
  currency: typeof AI_CATALOG_CURRENCY;
  min: number;
  max: number;
  isRange: boolean;
  compareAt: number | null;
  discountPercent: number | null;
}

export interface AiCatalogInventory {
  inStock: true;
  totalStock: number;
  availableSizes: string[];
  availableColors: string[];
  variants: AiCatalogVariant[];
}

/**
 * Public, allowlisted catalog data safe to persist in an AI message or send to
 * the storefront. It intentionally excludes SKU, optionKey, original images,
 * admin-only fields, reviews, and raw Prisma records.
 */
export interface AiCatalogProduct {
  id: string;
  name: string;
  slug: string;
  canonicalPath: string;
  description: string | null;
  fabric: string | null;
  careGuide: string | null;
  category: AiCatalogCategory;
  images: AiCatalogImage[];
  price: AiCatalogPrice;
  inventory: AiCatalogInventory;
  badges: Array<"new" | "featured" | "trending" | "sale">;
}

export interface AiCatalogMatch {
  product: AiCatalogProduct;
  score: number;
  reasons: string[];
}

export interface AiCatalogSearchResult {
  products: AiCatalogMatch[];
  totalReturned: number;
  query: string | null;
  appliedFilters: {
    categorySlug: string | null;
    size: string | null;
    colors: string[];
    minPrice: number | null;
    maxPrice: number | null;
    occasion: AiOccasion | null;
    saleOnly: boolean;
  };
}

export interface AiInventoryResult {
  status: "available" | "selection_required" | "unavailable" | "not_found";
  productId: string;
  requestedQuantity: number;
  variant: AiCatalogVariant | null;
  availableVariants: AiCatalogVariant[];
  availableSizes: string[];
  availableColors: string[];
  message: string;
}

export interface AiOutfitItem {
  slot: AiOutfitSlot;
  product: AiCatalogProduct;
  selectedVariant: AiCatalogVariant | null;
  unitPrice: number;
  priceKind: "exact" | "starting";
  requiresSelection: boolean;
  matchReasons: string[];
}

export interface AiOutfitResult {
  title: string;
  occasion: AiOccasion;
  currency: typeof AI_CATALOG_CURRENCY;
  items: AiOutfitItem[];
  startingTotal: number;
  exactTotal: number | null;
  totalKind: "exact" | "starting";
  requiresSelection: boolean;
  requestedBudget: number | null;
  withinBudget: boolean | null;
  complete: boolean;
  missingSlots: AiOutfitSlot[];
}

export const AI_CUSTOM_STYLE_KIND = "CUSTOM_STYLE_IDEA" as const;

/**
 * A creative sewing concept, not a LAMPSI catalog record. Product identifiers,
 * prices, inventory and exact measurements are deliberately absent.
 */
export interface AiCustomLookIdea {
  title: string;
  occasion: string;
  silhouette: string;
  neckline: string;
  sleeveStyle: string;
  garmentLength: string;
  generalFit: string;
  fabricSuitability: string;
  liningRecommendation: string | null;
  colourCombinations: string[];
  detailIdeas: string[];
  modestyConsiderations: string | null;
  shoeSuggestions: string[];
  bagSuggestions: string[];
  accessorySuggestions: string[];
  tailorBrief: string;
}

export interface AiCustomLookResult {
  kind: typeof AI_CUSTOM_STYLE_KIND;
  ideas: AiCustomLookIdea[];
}

export interface CatalogSearchInput {
  query?: string | null;
  categorySlug?: string | null;
  size?: string | null;
  colors?: string[] | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  occasion?: AiOccasion | null;
  saleOnly?: boolean | null;
  sort?: "relevance" | "newest" | "price_asc" | "price_desc" | null;
  limit?: number | null;
}

export interface SimilarProductsInput {
  productId: string;
  size?: string | null;
  colors?: string[] | null;
  cheaperOnly?: boolean | null;
  maxPrice?: number | null;
  limit?: number | null;
}

export interface OccasionProductsInput {
  occasion: AiOccasion;
  size?: string | null;
  colors?: string[] | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  formality?: AiFormality | null;
  coverage?: AiCoverage | null;
  limit?: number | null;
}

export interface BudgetProductsInput {
  budget: number;
  query?: string | null;
  categorySlug?: string | null;
  size?: string | null;
  colors?: string[] | null;
  occasion?: AiOccasion | null;
  limit?: number | null;
}

export interface MatchingAccessoriesInput {
  anchorProductId: string;
  types?: AiAccessoryType[] | null;
  colors?: string[] | null;
  maxPrice?: number | null;
  limit?: number | null;
}

export interface OutfitBuilderInput {
  occasion: AiOccasion;
  budgetTotal?: number | null;
  clothingSize?: string | null;
  shoeSize?: string | null;
  colors?: string[] | null;
  avoidColors?: string[] | null;
  formality?: AiFormality | null;
  coverage?: AiCoverage | null;
  slots?: AiOutfitSlot[] | null;
}

export type AiCatalogToolName =
  | "search_products"
  | "get_product"
  | "get_product_variants"
  | "check_inventory"
  | "find_similar_products"
  | "find_products_by_occasion"
  | "find_products_by_budget"
  | "find_matching_accessories"
  | "build_outfit";

export type AiCatalogToolSuccess = {
  ok: true;
  tool: AiCatalogToolName;
  data:
    | AiCatalogProduct
    | AiCatalogProduct[]
    | AiCatalogMatch[]
    | AiCatalogVariant[]
    | AiCatalogSearchResult
    | AiInventoryResult
    | AiOutfitResult;
};

export type AiCatalogToolFailure = {
  ok: false;
  tool: string;
  error: {
    code: "INVALID_ARGUMENTS" | "UNKNOWN_TOOL" | "NOT_FOUND" | "CATALOG_UNAVAILABLE";
    message: string;
  };
};

export type AiCatalogToolResult = AiCatalogToolSuccess | AiCatalogToolFailure;
