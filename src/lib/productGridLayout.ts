export type ProductGridColumns = 1 | 2 | 3 | 4;

const PRODUCT_GRID_COLUMN_CLASSES: Record<ProductGridColumns, string> = {
  1: "grid-cols-1 mx-auto w-full max-w-sm",
  2: "grid-cols-2 mx-auto w-full max-w-2xl",
  3: "grid-cols-2 sm:grid-cols-3",
  4: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4",
};

const PRODUCT_GRID_BASE_CLASS =
  "grid gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-10 lg:gap-x-6 lg:gap-y-12";

export function productGridColumnsForItemCount(itemCount: number): ProductGridColumns {
  const normalizedCount = Number.isFinite(itemCount) ? Math.max(1, Math.floor(itemCount)) : 4;
  return Math.min(4, normalizedCount) as ProductGridColumns;
}

export function productGridClassName(columns: ProductGridColumns): string {
  return `${PRODUCT_GRID_BASE_CLASS} ${PRODUCT_GRID_COLUMN_CLASSES[columns]}`;
}

export function productCardImageSizes(columns: ProductGridColumns): string {
  if (columns === 1) return "(max-width: 639px) 100vw, 24rem";
  if (columns === 2) return "(max-width: 639px) 50vw, 21rem";
  if (columns === 3) return "(max-width: 639px) 50vw, 33vw";
  return "(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw";
}
