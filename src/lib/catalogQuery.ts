export type CatalogQueryOptions = {
  sort: string;
  show: number;
  page: number;
  category?: string;
  minPrice?: string;
  maxPrice?: string;
  size?: string;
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
  for (const key of ["category", "minPrice", "maxPrice", "size"] as const) {
    if (options[key]) params.set(key, options[key]);
  }
  for (const key of ["isNew", "isTrending", "isFeatured", "sale"] as const) {
    if (options[key]) params.set(key, "true");
  }
  return params;
}
