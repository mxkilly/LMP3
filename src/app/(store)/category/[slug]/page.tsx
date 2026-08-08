"use client";

import { useEffect, useState, Suspense } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import Image from "next/image";
import ProductGrid from "@/components/products/ProductGrid";
import type { Product } from "@/types";

type CategoryMeta = {
  title: string;
  description: string;
  heroImg?: string;
  heroColor?: string;
};

type ResolvedCategory = {
  name: string;
  slug: string;
  description?: string | null;
  image?: string | null;
};

const CATEGORY_META: Record<string, CategoryMeta> = {
  women: {
    title: "Women's Fashion",
    description: "Dresses, tops, jeans, sets & more",
    heroImg: "/categories/women.svg",
    heroColor: "#E91E8C",
  },
  men: {
    title: "Men's Fashion",
    description: "Shirts, trousers, streetwear & more",
    heroImg: "/categories/men.svg",
    heroColor: "#1C1917",
  },
  "curve-plus": {
    title: "Curve+ Fashion",
    description: "Inclusive styles for every body",
    heroImg: "/categories/curve-plus.svg",
    heroColor: "#9333ea",
  },
  kids: {
    title: "Kids' Fashion",
    description: "Cute styles for boys, girls & babies",
    heroImg: "/categories/kids.svg",
    heroColor: "#0ea5e9",
  },
  shoes: {
    title: "Shoes",
    description: "Heels, sneakers, sandals & more",
    heroImg: "/categories/shoes.svg",
    heroColor: "#D97706",
  },
  bags: {
    title: "Bags & Accessories",
    description: "Handbags, backpacks & more",
    heroImg: "/categories/bags.svg",
    heroColor: "#C9A84C",
  },
  "ankara-inspired": {
    title: "Ankara-Inspired",
    description: "Beautiful African print designs",
    heroImg: "/categories/ankara-inspired.svg",
    heroColor: "#B45309",
  },
  "kente-inspired": {
    title: "Kente-Inspired",
    description: "Celebrate Ghana's heritage",
    heroImg: "/categories/kente-inspired.svg",
    heroColor: "#047857",
  },
  sale: {
    title: "Sale",
    description: "Up to 70% off — while stocks last!",
    heroImg: "/categories/sale.svg",
    heroColor: "#DC2626",
  },
  dresses: {
    title: "Dresses",
    description: "Midi, maxi, mini & party dresses",
    heroImg: "/categories/dresses.svg",
    heroColor: "#E91E8C",
  },
};

function CategoryContent() {
  const { slug } = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [page, setPage] = useState(1);
  const [failedHeroSlug, setFailedHeroSlug] = useState<string | null>(null);
  const [resolvedCategory, setResolvedCategory] = useState<ResolvedCategory | null>(null);

  const sort = searchParams.get("sort") || "newest";
  const subcategory = searchParams.get("sub") || "";
  const heroImageFailed = failedHeroSlug === slug;

  useEffect(() => {
    setPage(1);
    setProducts([]);
    setTotal(0);
    setLoadError("");
    setFailedHeroSlug(null);
    setResolvedCategory(null);
  }, [slug, subcategory, sort]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    const params = new URLSearchParams();
    params.set("category", slug);
    params.set("sort", sort);
    params.set("page", String(page));
    params.set("limit", "20");
    if (subcategory) params.set("sub", subcategory);

    fetch(`/api/products?${params}`, { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Unable to load products");
        return payload;
      })
      .then(({ products: nextProducts, total: nextTotal, category }) => {
        if (controller.signal.aborted) return;
        setProducts((previous) =>
          page === 1 ? nextProducts || [] : [...previous, ...(nextProducts || [])]
        );
        setTotal(nextTotal || 0);
        if (page === 1) setResolvedCategory(category?.selected ?? null);
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoadError(error instanceof Error ? error.message : "Unable to load products");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [slug, subcategory, sort, page]);

  const fallbackMeta: CategoryMeta = CATEGORY_META[slug] || {
    title: slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    description: "Browse our collection",
  };
  const meta: CategoryMeta = resolvedCategory ? {
    title: resolvedCategory.name,
    description: resolvedCategory.description || fallbackMeta.description,
    heroImg: resolvedCategory.image || fallbackMeta.heroImg,
    heroColor: fallbackMeta.heroColor,
  } : fallbackMeta;

  function updateSort(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("sort", value);
    router.push(`?${params.toString()}`);
    setPage(1);
  }

  return (
    <div>
      {/* Category hero */}
      {meta.heroImg ? (
        <div
          className="relative h-44 sm:h-56 md:h-64 overflow-hidden"
          style={{ backgroundColor: meta.heroColor ?? "#111" }}
        >
          {!heroImageFailed && (
            <Image
              src={meta.heroImg}
              alt=""
              aria-hidden="true"
              fill
              className="object-cover"
              priority
              sizes="100vw"
              onError={() => setFailedHeroSlug(slug)}
            />
          )}
          <div
            className="absolute inset-0 flex flex-col items-center justify-center text-white text-center px-4"
            style={{ background: `linear-gradient(135deg, ${meta.heroColor ?? "#111"}cc 0%, rgba(0,0,0,0.5) 100%)` }}
          >
            <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-[0.1em] drop-shadow-lg" style={{ fontFamily: "var(--font-syne)" }}>
              {meta.title}
            </h1>
            <p className="text-white/75 text-sm mt-2 max-w-sm">{meta.description}</p>
            <p className="text-white/50 text-xs mt-1 font-semibold">{total} styles</p>
          </div>
        </div>
      ) : (
        <div className="container-store pt-8">
          <h1 className="section-heading">{meta.title}</h1>
          <p className="text-sm text-gray-500 mt-1">{meta.description} · {total} products</p>
        </div>
      )}

    <div className="container-store py-8">
      {/* Removed duplicate header when we have a hero */}
      {!meta.heroImg && (
        <div className="mb-6" />
      )}

      <div className="flex justify-end mb-4">
        <select
          value={sort}
          onChange={(e) => updateSort(e.target.value)}
          className="text-sm border border-gray-300 px-3 py-2 focus:outline-none focus:border-brand-black"
        >
          <option value="newest">Newest</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
          <option value="trending">Trending</option>
        </select>
      </div>

      {loadError && (
        <div role="alert" className="mb-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      <ProductGrid products={products} loading={loading} />

      {!loading && !loadError && products.length < total && (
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
  );
}

export default function CategoryPage() {
  return (
    <Suspense fallback={<div className="container-store py-8"><div className="h-8 bg-gray-100 shimmer w-48" /></div>}>
      <CategoryContent />
    </Suspense>
  );
}
