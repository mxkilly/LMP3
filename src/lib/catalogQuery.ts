export type CatalogQueryOptions = {
  sort: string;
  show: number;
  page: number;
  category?: string;
  minPrice?: string;
  maxPrice?: string;
  size?: string;
  within?: string;
  color?: string;
  occasion?: string;
  inStock?: boolean;
  facets?: boolean;
  isNew?: boolean;
  isTrending?: boolean;
  isFeatured?: boolean;
  sale?: boolean;
};

export function catalogRequestParams(baseParams: Record<string, string>, options: CatalogQueryOptions): URLSearchParams {
  const params = new URLSearchParams(Object.entries(baseParams));
  params.set("sort", options.sort);
  params.set("limit", String(options.show));
  params.set("page", String(options.page));
  for (const key of ["category", "minPrice", "maxPrice", "size", "within", "color", "occasion"] as const) {
    if (options[key]) params.set(key, options[key]);
  }
  for (const key of ["isNew", "isTrending", "isFeatured", "sale", "inStock", "facets"] as const) {
    if (options[key]) params.set(key, "true");
  }
  return params;
}
