import type { ProductGridDensity } from "@/lib/productGridLayout";

export const CATALOG_SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "trending", label: "Trending" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
] as const;

export const CATALOG_SHOW_OPTIONS = [24, 48, 60, 120] as const;

export const CATALOG_DENSITY_OPTIONS: Array<{
  value: ProductGridDensity;
  label: string;
}> = [
  { value: "larger", label: "Larger products" },
  { value: "standard", label: "Standard grid" },
  { value: "dense", label: "Dense grid" },
];

export type CatalogSort = (typeof CATALOG_SORT_OPTIONS)[number]["value"];

export function parseCatalogSort(value: string | null | undefined): CatalogSort {
  return CATALOG_SORT_OPTIONS.some((option) => option.value === value)
    ? value as CatalogSort
    : "featured";
}

export function parseCatalogShow(value: string | null | undefined): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return CATALOG_SHOW_OPTIONS.includes(parsed as (typeof CATALOG_SHOW_OPTIONS)[number])
    ? parsed
    : CATALOG_SHOW_OPTIONS[0];
}

export function parseCatalogDensity(value: string | null | undefined): ProductGridDensity {
  return CATALOG_DENSITY_OPTIONS.some((option) => option.value === value)
    ? value as ProductGridDensity
    : "standard";
}

export function parseCatalogPage(value: string | null | undefined): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) ? Math.max(1, parsed) : 1;
}
