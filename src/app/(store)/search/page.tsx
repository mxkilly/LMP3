"use client";

import { Suspense, useMemo } from "react";
import { Search } from "lucide-react";
import { useSearchParams } from "next/navigation";
import CatalogListing from "@/components/products/CatalogListing";

function SearchContent() {
  const searchParams = useSearchParams();
  const query = searchParams.get("q")?.trim() ?? "";
  const baseParams = useMemo(() => ({ search: query }), [query]);

  if (!query) {
    return (
      <main className="container-catalog py-24 text-center">
        <Search size={44} className="mx-auto mb-4 text-gray-200" aria-hidden="true" />
        <h1 className="text-xl font-black uppercase tracking-tight">What are you looking for?</h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-gray-500">Use the search control in the header to find a product, fabric, colour, or style.</p>
      </main>
    );
  }

  return (
    <main className="container-catalog py-8 sm:py-10">
      <header className="mb-7">
        <div className="mb-2 flex items-center gap-2 text-gray-500"><Search size={15} aria-hidden="true" /><span className="text-xs font-bold uppercase tracking-[0.18em]">Search results</span></div>
        <h1 className="section-heading">&ldquo;{query}&rdquo;</h1>
      </header>
      <CatalogListing
        baseParams={baseParams}
        showCategoryFilter
        emptyMessage={`No results for “${query}”. Try a broader search or clear the filters.`}
      />
    </main>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="container-catalog py-10"><div className="mb-8 h-9 w-64 bg-gray-100 shimmer" /><div className="h-96 bg-gray-50 shimmer" /></div>}>
      <SearchContent />
    </Suspense>
  );
}
