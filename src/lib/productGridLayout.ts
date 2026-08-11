export type ProductGridColumns = 1 | 2 | 3 | 4 | 5;
export type ProductGridDensity = "larger" | "standard" | "dense";

const PRODUCT_GRID_COLUMN_CLASSES: Record<ProductGridColumns, string> = {
  1: "grid-cols-1 mx-auto w-full max-w-sm",
  2: "grid-cols-2 mx-auto w-full max-w-2xl",
  3: "grid-cols-2 sm:grid-cols-3",
  4: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4",
  5: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5",
};

const PRODUCT_GRID_DENSITY_CLASSES: Record<ProductGridDensity, string> = {
  larger: "grid-cols-2 xl:grid-cols-3",
  standard: "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4",
  dense: "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5",
};

const PRODUCT_GRID_BASE_CLASS =
  "grid gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-10 lg:gap-x-6 lg:gap-y-12";

export function productGridColumnsForItemCount(itemCount: number): ProductGridColumns {
  const normalizedCount = Number.isFinite(itemCount) ? Math.max(1, Math.floor(itemCount)) : 4;
  return Math.min(4, normalizedCount) as ProductGridColumns;
}

export function productGridColumnsForDensity(
  itemCount: number,
  density: ProductGridDensity,
): ProductGridColumns {
  const maximum = density === "larger" ? 3 : density === "dense" ? 5 : 4;
  const normalizedCount = Number.isFinite(itemCount) ? Math.max(1, Math.floor(itemCount)) : maximum;
  return Math.min(maximum, normalizedCount) as ProductGridColumns;
}

export function productGridClassName(
  columns: ProductGridColumns,
  density?: ProductGridDensity,
): string {
  const columnClasses = density && columns >= 3
    ? PRODUCT_GRID_DENSITY_CLASSES[density]
    : PRODUCT_GRID_COLUMN_CLASSES[columns];
  return `${PRODUCT_GRID_BASE_CLASS} ${columnClasses}`;
}

export function productCardImageSizes(
  columns: ProductGridColumns,
  density?: ProductGridDensity,
): string {
  if (columns === 1) return "(max-width: 639px) 100vw, 24rem";
  if (columns === 2) return "(max-width: 639px) 50vw, 21rem";
  if (density === "larger") return "(max-width: 639px) 50vw, (max-width: 1279px) 33vw, 30vw";
  if (density === "dense") return "(max-width: 639px) 50vw, (max-width: 1279px) 33vw, (max-width: 1535px) 25vw, 20vw";
  if (columns === 3) return "(max-width: 639px) 50vw, 33vw";
  if (columns === 5) return "(max-width: 639px) 50vw, (max-width: 1023px) 33vw, (max-width: 1535px) 25vw, 20vw";
  return "(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw";
}
