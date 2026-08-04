"use client";

import { useEffect, useState, Suspense } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import Image from "next/image";
import ProductGrid from "@/components/products/ProductGrid";
import type { Product } from "@/types";

const CATEGORY_META: Record<string, { title: string; description: string; heroImg?: string; heroColor?: string }> = {
  women: {
    title: "Women's Fashion",
    description: "Dresses, tops, jeans, sets & more",
    heroImg: "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1200&h=400&fit=crop&auto=format&q=80",
    heroColor: "#E91E8C",
  },
  men: {
    title: "Men's Fashion",
    description: "Shirts, trousers, streetwear & more",
    heroImg: "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?w=1200&h=400&fit=crop&auto=format&q=80",
    heroColor: "#1C1917",
  },
  "curve-plus": {
    title: "Curve+ Fashion",
    description: "Inclusive styles for every body",
    heroImg: "https://images.unsplash.com/photo-1574180566232-aaad1b5b8450?w=1200&h=400&fit=crop&auto=format&q=80",
    heroColor: "#9333ea",
  },
  kids: {
    title: "Kids' Fashion",
    description: "Cute styles for boys, girls & babies",
    heroImg: "https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?w=1200&h=400&fit=crop&auto=format&q=80",
    heroColor: "#0ea5e9",
  },
  shoes: {
    title: "Shoes",
    description: "Heels, sneakers, sandals & more",
    heroImg: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=1200&h=400&fit=crop&auto=format&q=80",
    heroColor: "#D97706",
  },
  bags: {
    title: "Bags & Accessories",
    description: "Handbags, backpacks & more",
    heroImg: "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=1200&h=400&fit=crop&auto=format&q=80",
    heroColor: "#C9A84C",
  },
  "ankara-inspired": {
    title: "Ankara-Inspired",
    description: "Beautiful African print designs",
    heroImg: "https://images.unsplash.com/photo-1580974852861-c381510bc98a?w=1200&h=400&fit=crop&auto=format&q=80",
    heroColor: "#B45309",
  },
  "kente-inspired": {
    title: "Kente-Inspired",
    description: "Celebrate Ghana's heritage",
    heroImg: "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=1200&h=400&fit=crop&auto=format&q=80",
    heroColor: "#047857",
  },
  sale: {
    title: "Sale",
    description: "Up to 70% off — while stocks last!",
    heroImg: "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=1200&h=400&fit=crop&auto=format&q=80",
    heroColor: "#DC2626",
  },
  dresses: {
    title: "Dresses",
    description: "Midi, maxi, mini & party dresses",
    heroImg: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=1200&h=400&fit=crop&auto=format&q=80",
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
  const [page, setPage] = useState(1);

  const sort = searchParams.get("sort") || "newest";

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("category", slug);
    params.set("sort", sort);
    params.set("page", String(page));
    params.set("limit", "20");

    fetch(`/api/products?${params}`)
      .then((r) => r.json())
      .then(({ products, total }) => {
        setProducts((prev) =>
          page === 1 ? products || [] : [...prev, ...(products || [])]
        );
        setTotal(total || 0);
      })
      .finally(() => setLoading(false));
  }, [slug, sort, page]);

  const meta = CATEGORY_META[slug] || {
    title: slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    description: "Browse our collection",
  };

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
        <div className="relative h-44 sm:h-56 md:h-64 overflow-hidden">
          <Image
            src={meta.heroImg}
            alt={meta.title}
            fill
            className="object-cover"
            priority
            sizes="100vw"
          />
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
  );
}

export default function CategoryPage() {
  return (
    <Suspense fallback={<div className="container-store py-8"><div className="h-8 bg-gray-100 shimmer w-48" /></div>}>
      <CategoryContent />
    </Suspense>
  );
}
