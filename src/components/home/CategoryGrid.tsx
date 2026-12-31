"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import ScrollReveal from "@/components/ui/ScrollReveal";

interface HomepageCategory {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  images: string[];
  homepageLabel: string | null;
  homepageSubtitle: string | null;
  homepageOrder: number;
}

function CategoryMedia({ category }: { category: HomepageCategory }) {
  const [{ activeIndex, previousIndex }, setSlideState] = useState<{ activeIndex: number; previousIndex: number | null }>({
    activeIndex: 0,
    previousIndex: null,
  });
  const [pageVisible, setPageVisible] = useState(true);

  useEffect(() => {
    const onVisibilityChange = () => setPageVisible(!document.hidden);
    onVisibilityChange();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  useEffect(() => {
    if (!pageVisible || category.images.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const interval = window.setInterval(() => {
      setSlideState((current) => ({
        previousIndex: current.activeIndex,
        activeIndex: (current.activeIndex + 1) % category.images.length,
      }));
    }, 4000);
    return () => window.clearInterval(interval);
  }, [category.images, pageVisible]);

  const nextIndex = (activeIndex + 1) % category.images.length;
  const renderedIndexes = [...new Set([previousIndex, activeIndex, nextIndex].filter((index): index is number => index !== null))];
  return renderedIndexes.map((index) => (
    <Image
      key={category.images[index]}
      src={category.images[index]}
      alt=""
      fill
      className={`object-cover transition-transform duration-1000 ease-out ${index === activeIndex ? "z-10 scale-100 opacity-100" : "z-0 scale-105 opacity-0"}`}
      sizes="(max-width: 767px) 50vw, 25vw"
      aria-hidden="true"
      loading="lazy"
    />
  ));
}

export default function CategoryGrid({ categories }: { categories: HomepageCategory[] }) {
  const illustrated = categories.filter(category => category.images.length);
  if (!illustrated.length) return null;
  return (
    <section className="border-t border-gray-100 bg-white py-9 sm:py-12">
      <div className="container-store">
        <ScrollReveal className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-brand-black mb-1">
              Departments
            </p>
            <h2 className="section-heading">
              Shop by Category
            </h2>
          </div>
          <Link
            href="/shop"
            className="text-xs font-bold uppercase tracking-widest text-brand-black border-b border-brand-black pb-0.5 transition-colors whitespace-nowrap hover:text-brand-pink hover:border-brand-pink"
          >
            View all →
          </Link>
        </ScrollReveal>

        <ScrollReveal stagger className={`grid grid-cols-2 gap-3 lg:gap-4 ${illustrated.length === 3 ? "md:grid-cols-3" : "md:grid-cols-4"}`}>
          {illustrated.map(cat => (
            <div key={cat.id} className="min-w-0">
              <Link href={`/category/${cat.slug}`} className="group relative block aspect-[3/4] overflow-hidden bg-brand-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-pink">
                <CategoryMedia category={cat} />
                {cat.images.length > 0 && <div className="absolute inset-0 z-10 bg-gradient-to-t from-black/85 via-black/15 to-transparent transition-opacity duration-300 group-hover:opacity-90" />}
                <div className="absolute inset-x-0 bottom-0 z-20 p-3 lg:p-5">
                  <div className="mb-2 h-0.5 w-7 bg-brand-pink transition-[width] duration-300 group-hover:w-14" />
                  <span className="block break-words text-[clamp(.8rem,3.4vw,1.25rem)] font-black uppercase leading-tight tracking-tight text-white md:text-[clamp(.85rem,1.5vw,1.35rem)]" style={{ fontFamily: "var(--font-display)" }}>
                    {cat.homepageLabel || cat.name}
                  </span>
                  <span className="mt-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-white/80 transition-colors duration-200 group-hover:text-white">
                    {cat.homepageSubtitle || "Shop now"} →
                  </span>
                </div>
              </Link>
            </div>
          ))}
        </ScrollReveal>
      </div>
    </section>
  );
}
