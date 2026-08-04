"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import ProductGrid from "@/components/products/ProductGrid";
import type { Product } from "@/types";

function SearchContent() {
  const searchParams = useSearchParams();
  const q = searchParams.get("q") || "";
  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!q) return;
    setLoading(true);
    fetch(`/api/products?search=${encodeURIComponent(q)}&limit=40`)
      .then((r) => r.json())
      .then(({ products, total }) => {
        setProducts(products || []);
        setTotal(total || 0);
      })
      .finally(() => setLoading(false));
  }, [q]);

  if (!q) {
    return (
      <div className="container-store py-20 text-center">
        <Search size={48} className="mx-auto text-gray-200 mb-4" />
        <p className="text-lg font-bold text-gray-700 mb-2">What are you looking for?</p>
        <p className="text-sm text-gray-400">
          Use the search bar above to find dresses, tops, jeans, and more.
        </p>
      </div>
    );
  }

  return (
    <div className="container-store py-8">
      <div className="mb-6">
        <div className="flex items-center gap-2 text-gray-500 mb-2">
          <Search size={16} />
          <span className="text-sm">Search results for</span>
        </div>
        <h1 className="section-heading">&quot;{q}&quot;</h1>
        {!loading && (
          <p className="text-sm text-gray-500 mt-1">{total} result{total !== 1 ? "s" : ""}</p>
        )}
      </div>

      <ProductGrid
        products={products}
        loading={loading}
        emptyMessage={`No results for "${q}". Try a different search term.`}
      />
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="container-store py-8"><div className="h-8 bg-gray-100 shimmer w-64" /></div>}>
      <SearchContent />
    </Suspense>
  );
}
