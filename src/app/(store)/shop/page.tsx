"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import CatalogListing from "@/components/products/CatalogListing";

const shopEdits = [
  { label: "All styles", href: "/shop", key: "all" },
  { label: "Just dropped", href: "/shop?isNew=true", key: "new" },
  { label: "Trending", href: "/shop?isTrending=true", key: "trending" },
  { label: "On sale", href: "/shop?sale=true", key: "sale" },
  { label: "Featured", href: "/shop?isFeatured=true", key: "featured" },
] as const;

function ShopContent() {
  const searchParams = useSearchParams();
  const selectedEdit = searchParams.get("sale") === "true" ? "sale"
    : searchParams.get("isNew") === "true" ? "new"
    : searchParams.get("isTrending") === "true" ? "trending"
    : searchParams.get("isFeatured") === "true" || searchParams.get("featured") === "true" ? "featured" : "all";
  return (
    <main className="container-catalog py-5 sm:py-8">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-gray-200 pb-4">
        <h1 className="section-heading">{selectedEdit === "all" ? "Shop All" : shopEdits.find(item => item.key === selectedEdit)?.label}</h1>
        <nav className="flex max-w-full gap-2 overflow-x-auto py-1 scrollbar-hide" aria-label="Browse shop edits">
          {shopEdits.map((edit) => (
            <Link
              key={edit.key}
              href={edit.href}
              aria-current={selectedEdit === edit.key ? "page" : undefined}
              className={`inline-flex min-h-11 shrink-0 items-center border px-4 text-xs font-bold uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-pink ${
                selectedEdit === edit.key ? "border-brand-black bg-brand-black text-white" : "border-gray-300 bg-white text-gray-700 hover:border-brand-black"
              }`}
            >
              {edit.label}
            </Link>
          ))}
        </nav>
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
