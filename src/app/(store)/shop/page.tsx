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
    <main className="container-catalog py-7 sm:py-10">
      <header className="mb-7 border-b border-gray-200 pb-6 sm:mb-9 sm:pb-8">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.3em] text-brand-pink">LAMPSI / THE COLLECTION</p>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="section-heading">Shop All</h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-gray-600">Explore the latest styles. Start with an edit, then make it yours with filters.</p>
          </div>
          <span className="hidden text-[10px] font-bold uppercase tracking-[0.2em] text-gray-500 sm:block">Find your next look ↗</span>
        </div>
        <nav className="mt-6 flex gap-2 overflow-x-auto pb-1 scrollbar-hide" aria-label="Browse shop edits">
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
