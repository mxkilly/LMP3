"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { SlidersHorizontal, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import ProductGrid from "@/components/products/ProductGrid";
import type { Product } from "@/types";

const SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "trending", label: "Trending" },
];

const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
const PRICE_RANGES = [
  { label: "Under GH₵50", min: 0, max: 50 },
  { label: "GH₵50 – 100", min: 50, max: 100 },
  { label: "GH₵100 – 200", min: 100, max: 200 },
  { label: "GH₵200 – 400", min: 200, max: 400 },
  { label: "Over GH₵400", min: 400, max: 9999 },
];

function ShopContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const sort = searchParams.get("sort") || "newest";
  const category = searchParams.get("category") || "";
  const minPrice = searchParams.get("minPrice") || "";
  const maxPrice = searchParams.get("maxPrice") || "";
  const size = searchParams.get("size") || "";

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (sort) params.set("sort", sort);
      if (category) params.set("category", category);
      if (minPrice) params.set("minPrice", minPrice);
      if (maxPrice) params.set("maxPrice", maxPrice);
      if (size) params.set("size", size);
      params.set("limit", "20");
      params.set("page", String(page));

      const res = await fetch(`/api/products?${params}`);
      const data = await res.json();
      if (page === 1) {
        setProducts(data.products || []);
      } else {
        setProducts((prev) => [...prev, ...(data.products || [])]);
      }
      setTotal(data.total || 0);
    } finally {
      setLoading(false);
    }
  }, [sort, category, minPrice, maxPrice, size, page]);

  useEffect(() => {
    setPage(1);
  }, [sort, category, minPrice, maxPrice, size]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  function updateFilter(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    params.delete("page");
    router.push(`/shop?${params.toString()}`);
  }

  function clearFilters() {
    router.push("/shop");
  }

  const hasFilters = !!(category || minPrice || maxPrice || size);

  return (
    <div className="container-store py-8">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="section-heading">Shop All</h1>
          <p className="text-sm text-gray-500 mt-1">{total} products</p>
        </div>
        <div className="flex w-full items-center gap-2 min-[430px]:w-auto sm:gap-3">
          {/* Sort */}
          <select
            value={sort}
            onChange={(e) => updateFilter("sort", e.target.value)}
            className="min-h-11 min-w-0 flex-1 border border-gray-300 px-2 text-sm focus:border-brand-black focus:outline-none min-[430px]:px-3"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          {/* Filter toggle (mobile) */}
          <button
            onClick={() => setFiltersOpen(true)}
            className="flex min-h-11 flex-shrink-0 items-center gap-2 border border-gray-300 px-3 py-2 text-sm lg:hidden"
          >
            <SlidersHorizontal size={16} />
            Filters {hasFilters && "(active)"}
          </button>
        </div>
      </div>

      <div className="flex gap-8">
        {/* Sidebar filters — desktop */}
        <aside className="hidden lg:block w-56 flex-shrink-0">
          <FiltersPanel
            sort={sort}
            category={category}
            minPrice={minPrice}
            maxPrice={maxPrice}
            size={size}
            onUpdate={updateFilter}
            onClear={clearFilters}
            hasFilters={hasFilters}
          />
        </aside>

        {/* Products */}
        <div className="flex-1 min-w-0">
          <ProductGrid products={products} loading={loading} />

          {!loading && products.length < total && (
            <div className="mt-10 text-center">
              <button
                onClick={() => setPage((p) => p + 1)}
                className="btn-outline px-10"
              >
                Load More
              </button>
            </div>
          )}
        </div>
      </div>

      <Dialog.Root open={filtersOpen} onOpenChange={setFiltersOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="store-dialog-overlay fixed inset-0 z-[200] bg-black/50 lg:hidden" />
          <Dialog.Content className="store-dialog-content fixed inset-y-0 right-0 z-[201] w-[min(22rem,92vw)] overflow-y-auto bg-white p-5 focus:outline-none lg:hidden sm:p-6">
            <div className="flex items-center justify-between mb-6">
              <Dialog.Title className="font-bold text-lg">Filters</Dialog.Title>
              <Dialog.Description className="sr-only">Filter products by size and price.</Dialog.Description>
              <Dialog.Close className="flex h-11 w-11 items-center justify-center" aria-label="Close filters">
                <X size={20} />
              </Dialog.Close>
            </div>
            <FiltersPanel
              sort={sort}
              category={category}
              minPrice={minPrice}
              maxPrice={maxPrice}
              size={size}
              onUpdate={(k, v) => {
                updateFilter(k, v);
                setFiltersOpen(false);
              }}
              onClear={() => {
                clearFilters();
                setFiltersOpen(false);
              }}
              hasFilters={hasFilters}
            />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="container-store py-8"><div className="h-8 bg-gray-100 shimmer w-48 mb-6" /></div>}>
      <ShopContent />
    </Suspense>
  );
}

function FiltersPanel({
  category,
  minPrice,
  maxPrice,
  size,
  onUpdate,
  onClear,
  hasFilters,
}: {
  sort: string;
  category: string;
  minPrice: string;
  maxPrice: string;
  size: string;
  onUpdate: (k: string, v: string) => void;
  onClear: () => void;
  hasFilters: boolean;
}) {
  return (
    <div className="space-y-6">
      {hasFilters && (
        <button
          onClick={onClear}
          className="text-xs font-bold uppercase tracking-widest text-brand-red border-b border-brand-red pb-0.5"
        >
          Clear All Filters
        </button>
      )}

      {/* Size */}
      <div>
        <p className="font-bold text-xs uppercase tracking-widest mb-3">Size</p>
        <div className="flex flex-wrap gap-2">
          {SIZES.map((s) => {
            const active = size === s;
            return (
              <button
                key={s}
                onClick={() => onUpdate("size", active ? "" : s)}
                className={`border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-brand-black bg-brand-black text-white"
                    : "border-gray-300 hover:border-brand-black"
                }`}
              >
                {s}
              </button>
            );
          })}
        </div>
      </div>

      {/* Price Range */}
      <div>
        <p className="font-bold text-xs uppercase tracking-widest mb-3">
          Price
        </p>
        <div className="space-y-2">
          {PRICE_RANGES.map((r) => {
            const active = minPrice === String(r.min) && maxPrice === String(r.max);
            return (
              <button
                key={r.label}
                onClick={() => {
                  onUpdate("minPrice", String(r.min));
                  onUpdate("maxPrice", String(r.max));
                }}
                className={`block w-full text-left text-sm py-1.5 px-2 transition-colors ${
                  active
                    ? "bg-brand-black text-white font-semibold"
                    : "text-gray-600 hover:text-brand-black"
                }`}
              >
                {r.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Category quick links */}
      <div>
        <p className="font-bold text-xs uppercase tracking-widest mb-3">
          Category
        </p>
        <div className="space-y-1">
          {[
            { label: "Women", value: "women" },
            { label: "Men", value: "men" },
            { label: "Curve+", value: "curve-plus" },
            { label: "Kids", value: "kids" },
            { label: "Shoes", value: "shoes" },
            { label: "Sale", value: "sale" },
          ].map((c) => (
            <button
              key={c.value}
              onClick={() => onUpdate("category", category === c.value ? "" : c.value)}
              className={`block w-full text-left text-sm py-1.5 px-2 transition-colors ${
                category === c.value
                  ? "font-bold text-brand-black"
                  : "text-gray-600 hover:text-brand-black"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
