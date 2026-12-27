"use client";

import Link from "next/link";
import Image from "next/image";
import ScrollReveal from "@/components/ui/ScrollReveal";
import type { HomepageCategory } from "@/components/home/CategoryGrid";

/**
 * Featured category strip — sits between the hero and the category grid.
 *
 * Image-backed tiles in a horizontal scroll so the first thing a shopper
 * sees after the hero is a route *into* the catalog, not text pills. Each
 * tile zooms on hover and carries a "Shop" prompt, mirroring the destination
 * strips fashion sites use to make the homepage feel shoppable rather than
 * static.
 */
export default function FeaturedCategoryStrip({
  categories,
}: { categories: HomepageCategory[] }) {
  const featured = categories.filter((c) => Boolean(c.image && c.homepageLabel)).slice(0, 6);

  if (featured.length === 0) return null;

  return (
    <section className="border-y border-black/5 bg-white py-8">
      <ScrollReveal className="container-store">
        <div className="flex items-end justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gray-500 mb-1">
              Shop the look
            </p>
            <h2 className="section-heading">Featured categories</h2>
          </div>
          <Link
            href="/shop"
            className="text-xs font-bold uppercase tracking-widest text-brand-black border-b border-brand-black pb-0.5 transition-colors whitespace-nowrap hover:text-brand-pink"
          >
            View all categories →
          </Link>
        </div>

        <nav
          aria-label="Featured categories"
          className="lampsi-scroll-x flex items-center gap-4 overflow-x-auto px-1 py-2"
        >
          {featured.map((cat) => {
            const image = cat.images?.[0] || cat.image || null;
            const label = cat.homepageLabel || `Shop ${cat.name}`;
            return (
              <Link
                key={cat.id}
                href={`/category/${cat.slug}`}
                className="group shrink-0 relative w-48 rounded-xl overflow-hidden border border-black/10 bg-gray-50 transition-shadow duration-300 hover:shadow-[0_16px_48px_-16px_rgba(0,0,0,0.18)]"
              >
                <div className="relative aspect-square overflow-hidden bg-gray-100">
                  {image ? (
                    <Image
                      src={image}
                      alt=""
                      fill
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                      sizes="(max-width: 640px) 100vw, 48vw"
                      loading="lazy"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center border border-dashed border-gray-300 text-gray-400 text-xs font-bold uppercase">
                      {cat.name.slice(0, 2)}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                </div>
                <div className="p-3">
                  <p className="font-black text-brand-black text-sm uppercase tracking-wider leading-tight line-clamp-2">
                    {cat.name}
                  </p>
                  <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-brand-pink">
                    {label}
                    <span className="text-xs">→</span>
                  </span>
                </div>
              </Link>
            );
          })}
        </nav>
      </ScrollReveal>
    </section>
  );
}
