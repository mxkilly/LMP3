"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useDepartments } from "@/components/layout/DepartmentContext";
import type { StorefrontNavigationItem } from "@/lib/storefrontNavigation";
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
  sale: { title: "Sale", description: "Shop reduced prices", heroImg: "/categories/sale.svg", heroColor: "#DC2626" },
  dresses: { title: "Dresses", description: "Midi, maxi, mini & party dresses", heroImg: "/categories/dresses.svg", heroColor: "#E91E8C" },
};

function CollectionLinks({ department, slug, subcategory }: {
  department: StorefrontNavigationItem; slug: string; subcategory: string;
}) {
  const within = useSearchParams().get("within") || "";
  const links = [{ name: `All ${department.name}`, href: department.href }, ...department.children, ...(department.edit?.styles ?? [])];
  if (links.length < 2) return null;
  return (
    <nav aria-label="Related collections" className="lampsi-scroll-x -mt-4 mb-5 flex gap-6 overflow-x-auto border-b border-gray-200">
      {links.map(link => {
        const [path, params] = link.href.split("?");
        const target = new URLSearchParams(params);
        const selected = path === `/category/${slug}` && (target.get("sub") || "") === subcategory &&
          (target.get("within") || "") === within;
        return <Link key={link.href} href={link.href} aria-current={selected ? "page" : undefined}
          className="flex min-h-11 shrink-0 items-center border-b-2 border-transparent text-sm font-bold hover:text-[#831744] aria-[current=page]:border-[#831744] aria-[current=page]:text-[#831744]">
          {link.name}
        </Link>;
      })}
    </nav>
  );
}

function CategoryContent() {
  const { slug } = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const subcategory = searchParams.get("sub") ?? "";
  const [resolved, setResolved] = useState<ResolvedCategory | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [heroFailed, setHeroFailed] = useState(false);
  const baseParams = useMemo(() => ({ category: slug, ...(subcategory ? { sub: subcategory } : {}) }), [slug, subcategory]);

  useEffect(() => { setResolved(null); setTotal(null); setHeroFailed(false); }, [slug, subcategory]);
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

  const departments = useDepartments();
  const department = departments.find(d => d.slug === slug) ?? departments.find(d => d.children.some(c => c.slug === slug));
  const picks = department?.edit?.picks ?? [];
  const isParent = department?.slug === slug && !subcategory;
  const count = total === null ? "" : `${total} ${total === 1 ? "style" : "styles"}`;
  return (
    <main>
      {isParent && picks.length > 0 && !resolved?.image && !department.image ? (
        <header className="bg-[#431127] text-white">
          <div className="container-catalog flex min-h-40 items-stretch sm:min-h-56">
            <div className="flex min-w-0 flex-1 flex-col justify-center gap-3 py-6 pr-4">
              <Link href="/shop" className="self-start text-[10px] font-bold uppercase tracking-[.22em] text-brand-gold hover:underline">Shop all</Link>
              <h1 className="text-xl font-extrabold uppercase leading-tight tracking-tight sm:text-3xl lg:text-4xl">{department.name}</h1>
              {resolved?.description && <p className="text-sm">{resolved.description}</p>}
              <p className="min-h-5 text-sm" aria-live="polite">{count}</p>
            </div>
            {picks.map((pick, index) => (
              <Link key={pick.slug} href={`/product/${pick.slug}`} aria-label={`Shop ${pick.name}`}
                className={`group relative w-[35%] max-w-56 overflow-hidden sm:w-1/4 ${index ? "hidden sm:block" : ""}`}>
                <Image src={pick.image} alt="" fill sizes="(max-width:640px) 35vw, 224px" className="object-cover object-top transition-transform duration-300 motion-safe:group-hover:scale-105" />
                <ArrowUpRight size={28} className="absolute bottom-2 right-2 bg-white p-1.5 text-black" aria-hidden />
              </Link>
            ))}
          </div>
        </header>
      ) : meta.heroImg ? (
        <header className="relative h-48 overflow-hidden sm:h-60 md:h-72" style={{ backgroundColor: meta.heroColor ?? "#111" }}>
          {!heroFailed && <Image src={meta.heroImg} alt="" fill priority sizes="100vw" className="object-cover" onError={() => setHeroFailed(true)} />}
          <div className="absolute inset-0 bg-black/45" aria-hidden="true" />
          <div className="container-catalog relative flex h-full flex-col items-center justify-center px-4 text-center text-white">
            <h1 className="text-3xl font-black uppercase tracking-[0.08em] drop-shadow-sm sm:text-4xl">{meta.title}</h1>
            <p className="mt-2 max-w-lg text-sm text-white/80">{meta.description}</p>
            <p className="mt-2 text-xs font-semibold text-white" aria-live="polite">{count}</p>
          </div>
        </header>
      ) : (
        <header className="container-catalog pt-9">
          <h1 className="section-heading">{meta.title}</h1>
          <p className="mt-2 text-sm text-gray-500">{meta.description}</p>
        </header>
      )}

      <div className="container-catalog py-8 sm:py-10">
        {department && <CollectionLinks department={department} slug={slug} subcategory={subcategory} />}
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
