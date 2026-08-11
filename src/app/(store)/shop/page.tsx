"use client";

import { Suspense } from "react";
import CatalogListing from "@/components/products/CatalogListing";

function ShopContent() {
  return (
    <main className="container-catalog py-8 sm:py-10">
      <header className="mb-7 max-w-2xl">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.3em] text-brand-gold">The full edit</p>
        <h1 className="section-heading">Shop All</h1>
        <p className="mt-2 text-sm leading-relaxed text-gray-500">Explore every active style, then narrow the edit by category, size, price, or the way you prefer to browse.</p>
      </header>
      <CatalogListing showCategoryFilter emptyMessage="No products match these filters. Try clearing one or more selections." />
    </main>
  );
}

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="container-catalog py-10"><div className="mb-8 h-9 w-48 bg-gray-100 shimmer" /><div className="h-96 bg-gray-50 shimmer" /></div>}>
      <ShopContent />
    </Suspense>
  );
}
