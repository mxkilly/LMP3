"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useParams, useSearchParams } from "next/navigation";
import CatalogListing from "@/components/products/CatalogListing";

type CategoryMeta = { title: string; description: string; heroImg?: string; heroColor?: string };
type ResolvedCategory = { name: string; slug: string; description?: string | null; image?: string | null };

const CATEGORY_META: Record<string, CategoryMeta> = {
  women: { title: "Women's Fashion", description: "Dresses, tops, jeans, sets & more", heroImg: "/categories/women.svg", heroColor: "#E91E8C" },
  men: { title: "Men's Fashion", description: "Shirts, trousers, streetwear & more", heroImg: "/categories/men.svg", heroColor: "#1C1917" },
  "curve-plus": { title: "Curve+ Fashion", description: "Inclusive styles for every body", heroImg: "/categories/curve-plus.svg", heroColor: "#9333ea" },
  kids: { title: "Kids' Fashion", description: "Cute styles for boys, girls & babies", heroImg: "/categories/kids.svg", heroColor: "#0ea5e9" },
  shoes: { title: "Shoes", description: "Heels, sneakers, sandals & more", heroImg: "/categories/shoes.svg", heroColor: "#D97706" },
  bags: { title: "Bags & Accessories", description: "Handbags, backpacks & more", heroImg: "/categories/bags.svg", heroColor: "#C9A84C" },
  "ankara-inspired": { title: "Ankara-Inspired", description: "Beautiful African print designs", heroImg: "/categories/ankara-inspired.svg", heroColor: "#B45309" },
  "kente-inspired": { title: "Kente-Inspired", description: "Celebrate Ghana's heritage", heroImg: "/categories/kente-inspired.svg", heroColor: "#047857" },
  sale: { title: "Sale", description: "Up to 70% off — while stocks last", heroImg: "/categories/sale.svg", heroColor: "#DC2626" },
  dresses: { title: "Dresses", description: "Midi, maxi, mini & party dresses", heroImg: "/categories/dresses.svg", heroColor: "#E91E8C" },
};

function CategoryContent() {
  const { slug } = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const subcategory = searchParams.get("sub") ?? "";
  const [resolved, setResolved] = useState<ResolvedCategory | null>(null);
  const [total, setTotal] = useState(0);
  const [heroFailed, setHeroFailed] = useState(false);
  const baseParams = useMemo(() => ({ category: slug, ...(subcategory ? { sub: subcategory } : {}) }), [slug, subcategory]);

  useEffect(() => { setResolved(null); setTotal(0); setHeroFailed(false); }, [slug, subcategory]);
  const handleMeta = useCallback((meta: { total: number; category?: { selected?: ResolvedCategory | null } | null }) => {
    setTotal(meta.total);
    setResolved(meta.category?.selected ?? null);
  }, []);

  const fallback = CATEGORY_META[slug] ?? {
    title: slug.replace(/-/g, " ").replace(/\b\w/g, (character) => character.toUpperCase()),
    description: "Browse the complete collection",
  };
  const meta: CategoryMeta = resolved ? {
    title: resolved.name,
    description: resolved.description || fallback.description,
    heroImg: resolved.image || fallback.heroImg,
    heroColor: fallback.heroColor,
  } : fallback;

  return (
    <main>
      {meta.heroImg ? (
        <header className="relative h-48 overflow-hidden sm:h-60 md:h-72" style={{ backgroundColor: meta.heroColor ?? "#111" }}>
          {!heroFailed && <Image src={meta.heroImg} alt="" fill priority sizes="100vw" className="object-cover" onError={() => setHeroFailed(true)} />}
          <div className="absolute inset-0 bg-black/45" aria-hidden="true" />
          <div className="container-catalog relative flex h-full flex-col items-center justify-center px-4 text-center text-white">
            <h1 className="text-3xl font-black uppercase tracking-[0.08em] drop-shadow-sm sm:text-4xl">{meta.title}</h1>
            <p className="mt-2 max-w-lg text-sm text-white/80">{meta.description}</p>
            <p className="mt-2 text-xs font-semibold text-white/65" aria-live="polite">{total} {total === 1 ? "style" : "styles"}</p>
          </div>
        </header>
      ) : (
        <header className="container-catalog pt-9">
          <h1 className="section-heading">{meta.title}</h1>
          <p className="mt-2 text-sm text-gray-500">{meta.description}</p>
        </header>
      )}

      <div className="container-catalog py-8 sm:py-10">
        <CatalogListing
          baseParams={baseParams}
          onResponseMeta={handleMeta}
          emptyMessage={`No products are currently available in ${meta.title}.`}
        />
      </div>
    </main>
  );
}

export default function CategoryPage() {
  return (
    <Suspense fallback={<div className="container-catalog py-10"><div className="h-48 bg-gray-100 shimmer" /><div className="mt-8 h-96 bg-gray-50 shimmer" /></div>}>
      <CategoryContent />
    </Suspense>
  );
}
