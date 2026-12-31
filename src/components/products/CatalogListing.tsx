"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from "lucide-react";
import Image from "next/image";
import { EDIT_TITLES, type StyleFacets } from "@/lib/styleEdits";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  parseCatalogDensity,
  parseCatalogPage,
  parseCatalogShow,
  parseCatalogSort,
} from "@/lib/catalogControls";
import { catalogRequestParams } from "@/lib/catalogQuery";
import type { Product } from "@/types";
import ProductGrid from "@/components/products/ProductGrid";
import CatalogFilters, { type CatalogCategoryOption } from "@/components/products/CatalogFilters";
import CatalogToolbar from "@/components/products/CatalogToolbar";

type CategoryNode = {
  name: string;
  slug: string;
  children?: CategoryNode[];
};

type CatalogResponseMeta = {
  total: number;
  category?: { selected?: { name: string; slug: string; description?: string | null; image?: string | null } | null } | null;
};
const noFacets: StyleFacets = { sizes: [], colors: [], occasions: [] };

function flattenCategories(nodes: CategoryNode[], depth = 0): CatalogCategoryOption[] {
  return nodes.flatMap((node) => [
    { name: node.name, slug: node.slug, depth },
    ...flattenCategories(node.children ?? [], depth + 1),
  ]);
}

export default function CatalogListing({
  baseParams = {},
  emptyMessage,
  showCategoryFilter = false,
  onResponseMeta,
}: {
  baseParams?: Record<string, string>;
  emptyMessage?: string;
  showCategoryFilter?: boolean;
  onResponseMeta?: (meta: CatalogResponseMeta) => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [categories, setCategories] = useState<CatalogCategoryOption[]>([]);
  const [retryKey, setRetryKey] = useState(0);
  const [facets, setFacets] = useState<StyleFacets>(noFacets);

  const sort = parseCatalogSort(searchParams.get("sort"));
  const show = parseCatalogShow(searchParams.get("show"));
  const density = parseCatalogDensity(searchParams.get("density"));
  const page = parseCatalogPage(searchParams.get("page"));
  const category = showCategoryFilter ? searchParams.get("category") ?? "" : "";
  const minPrice = searchParams.get("minPrice") ?? "";
  const maxPrice = searchParams.get("maxPrice") ?? "";
  const size = searchParams.get("size") ?? "";
  const color = searchParams.get("color") ?? "";
  const occasion = searchParams.get("occasion") ?? "";
  const within = searchParams.get("within") ?? "";
  const inStock = searchParams.get("inStock") === "true";
  const isNew = searchParams.get("isNew") === "true";
  const isTrending = searchParams.get("isTrending") === "true";
  const isFeatured = searchParams.get("isFeatured") === "true" || searchParams.get("featured") === "true";
  const sale = searchParams.get("sale") === "true";
  const baseParamsKey = useMemo(
    () => JSON.stringify(Object.entries(baseParams).sort(([a], [b]) => a.localeCompare(b))),
    [baseParams],
  );

  const updateQuery = useCallback((updates: Record<string, string>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!("page" in updates)) next.delete("page");
    const query = next.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: "page" in updates });
  }, [pathname, router, searchParams]);

  useEffect(() => {
    if (!showCategoryFilter) return;
    const controller = new AbortController();
    fetch("/api/categories", { signal: controller.signal })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Unable to load categories")))
      .then((payload) => setCategories(flattenCategories(payload.categories ?? [])))
      .catch((error) => {
        if (!(error instanceof DOMException && error.name === "AbortError")) setCategories([]);
      });
    return () => controller.abort();
  }, [showCategoryFilter]);

  useEffect(() => {
    const controller = new AbortController();
    const params = catalogRequestParams(Object.fromEntries(JSON.parse(baseParamsKey) as Array<[string, string]>), {
      sort, show, page, category, minPrice, maxPrice, size, isNew, isTrending, isFeatured, sale,
      color, occasion, within, inStock, facets: true,
    });

    setLoading(true);
    setLoadError("");
    fetch(`/api/products?${params.toString()}`, { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Unable to load products");
        return payload;
      })
      .then((payload) => {
        if (controller.signal.aborted) return;
        setFacets(payload.facets ?? noFacets);
        const nextProducts = payload.products ?? [];
        const nextTotal = Number(payload.total) || 0;
        setProducts(nextProducts);
        setTotal(nextTotal);
        onResponseMeta?.({ total: nextTotal, category: payload.category });
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setProducts([]);
        setTotal(0);
        setLoadError(error instanceof Error ? error.message : "Unable to load products");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [baseParamsKey, category, color, occasion, within, inStock, isFeatured, isNew, isTrending, maxPrice, minPrice, onResponseMeta, page, retryKey, sale, show, size, sort]);

  const totalPages = Math.max(1, Math.ceil(total / show));
  const active: [string, string, Record<string, string>][] = [
    ["isNew", isNew ? "New arrivals" : "", { isNew: "" }],
    ["isTrending", isTrending ? "Trending" : "", { isTrending: "" }],
    ["isFeatured", isFeatured ? "Featured" : "", { isFeatured: "", featured: "" }],
    ["sale", sale ? "On sale" : "", { sale: "" }],
    ["category", categories.find(item => item.slug === category)?.name || category, { category: "" }],
    ["size", size && `Size ${size}`, { size: "" }],
    ["price", minPrice || maxPrice ? `GH₵${minPrice || "0"}–${maxPrice || "any"}` : "", { minPrice: "", maxPrice: "" }],
    ["color", color, { color: "" }],
    ["occasion", Object.hasOwn(EDIT_TITLES, occasion) ? EDIT_TITLES[occasion] : occasion, { occasion: "" }],
    ["within", within && `“${within}”`, { within: "" }],
    ["inStock", inStock ? "In stock" : "", { inStock: "" }],
  ];
  const chips = active.filter(([, label]) => label);
  const hasFilters = chips.length > 0;
  const clearFilters = () => updateQuery(Object.assign({}, ...active.map(([, , reset]) => reset)));
  const filters = (
    <CatalogFilters
      category={category}
      minPrice={minPrice}
      maxPrice={maxPrice}
      size={size}
      color={color} occasion={occasion}
      inStock={inStock} facets={facets} hasFilters={hasFilters}
      categories={categories}
      showCategories={showCategoryFilter}
      onChange={updateQuery}
      onClear={clearFilters}
    />
  );

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <form key={within} role="search" className="flex min-w-0 flex-1 basis-44 items-center border-b border-gray-400 focus-within:border-black lg:max-w-sm"
          action={form => updateQuery({ within: String(form.get("within") || "").trim() })}>
          <input name="within" type="search" defaultValue={within} maxLength={100} aria-label="Search within this collection" placeholder="Search this collection" className="min-h-11 min-w-0 flex-1 bg-transparent text-base outline-none sm:text-sm" />
          <button type="submit" className="grid h-11 w-11 place-items-center hover:text-brand-pink" aria-label="Search collection"><Search size={19} /></button>
        </form>
        <button
          type="button"
          onClick={() => setFilterOpen(true)}
          aria-expanded={filterOpen}
          className="inline-flex min-h-11 items-center gap-2 border border-gray-300 bg-white px-3 text-sm font-semibold hover:border-brand-black lg:hidden"
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          Filters{hasFilters ? ` (${chips.length})` : ""}
        </button>
        {facets.occasions.length > 0 && <div className="lampsi-scroll-x flex w-full gap-2 overflow-x-auto py-1 lg:ml-auto lg:w-auto" aria-label="Shop by occasion">
          {facets.occasions.map(({ label, image }) => (
            <button key={label} type="button" aria-pressed={occasion === label} onClick={() => updateQuery({ occasion: occasion === label ? "" : label })}
              className="flex shrink-0 items-center gap-2 border border-gray-200 pr-3 text-xs font-semibold hover:border-black aria-pressed:border-black aria-pressed:bg-black aria-pressed:text-white">
              {image && <Image src={image} width={44} height={50} alt="" className="h-12 w-11 object-cover" />}
              <span className="py-3 pl-1">{EDIT_TITLES[label]}</span>
            </button>
          ))}
        </div>}
      </div>

      <div className="grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] xl:gap-10">
        <aside className="hidden border-r border-gray-200 pr-6 lg:block" aria-label="Product filters">
          <div className="sticky top-32 max-h-[calc(100dvh-9rem)] overflow-y-auto pr-2">{filters}</div>
        </aside>

        <div className="min-w-0">
          {hasFilters && (
            <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-gray-600">Your edit:</span>
              {chips.map(([key, label, reset]) => (
                <button key={key} type="button" aria-label={`Remove ${label}`} onClick={() => updateQuery(reset)}
                  className="flex min-h-10 max-w-full items-center gap-2 break-all border border-gray-200 bg-gray-50 px-3 text-left font-medium hover:border-black">
                  {label}<X size={13} className="shrink-0" />
                </button>
              ))}
              <button type="button" onClick={clearFilters} className="min-h-11 px-2 font-bold underline underline-offset-4 hover:text-brand-pink">Clear filters</button>
            </div>
          )}
          <CatalogToolbar total={total} page={page} show={show} sort={sort} density={density} onChange={updateQuery} />

          {loadError && (
            <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <span>{loadError}</span>
              <button type="button" onClick={() => setRetryKey((value) => value + 1)} className="min-h-10 font-bold underline underline-offset-4">Try again</button>
            </div>
          )}

          <ProductGrid products={products} loading={loading} density={density}
            emptyMessage={hasFilters ? "No matches for this combination. Remove a filter to see more styles." : emptyMessage} />

          {!loading && !loadError && totalPages > 1 && (
            <nav className="mt-12 flex items-center justify-center gap-3" aria-label="Product results pages">
              <button type="button" disabled={page <= 1} onClick={() => updateQuery({ page: String(page - 1) })} className="inline-flex min-h-11 items-center gap-1 border border-gray-300 px-4 text-sm font-semibold hover:border-brand-black disabled:cursor-not-allowed disabled:opacity-40">
                <ChevronLeft size={16} aria-hidden="true" /> Previous
              </button>
              <span className="px-2 text-sm text-gray-500">Page {Math.min(page, totalPages)} of {totalPages}</span>
              <button type="button" disabled={page >= totalPages} onClick={() => updateQuery({ page: String(page + 1) })} className="inline-flex min-h-11 items-center gap-1 border border-gray-300 px-4 text-sm font-semibold hover:border-brand-black disabled:cursor-not-allowed disabled:opacity-40">
                Next <ChevronRight size={16} aria-hidden="true" />
              </button>
            </nav>
          )}
        </div>
      </div>

      <Dialog.Root open={filterOpen} onOpenChange={setFilterOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="store-dialog-overlay fixed inset-0 z-[200] bg-black/50 lg:hidden" />
          <Dialog.Content className="store-dialog-content fixed inset-y-0 right-0 z-[201] w-[min(24rem,94vw)] overflow-y-auto bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 focus:outline-none lg:hidden sm:px-6">
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <Dialog.Title className="text-lg font-black uppercase tracking-tight">Filters</Dialog.Title>
                <Dialog.Description className="mt-1 text-xs text-gray-500">Narrow this collection to your style.</Dialog.Description>
              </div>
              <Dialog.Close className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full hover:bg-gray-100" aria-label="Close filters"><X size={20} aria-hidden="true" /></Dialog.Close>
            </div>
            {filters}
            <div className="sticky bottom-0 mt-6 bg-white py-3">
              <Dialog.Close className="btn-sweep btn-sweep-right btn-sweep-pink min-h-12 w-full bg-brand-black px-5 text-sm font-bold uppercase tracking-[0.14em] text-white">{loading ? "Updating…" : `View results (${total})`}</Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
