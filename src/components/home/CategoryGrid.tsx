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

  if (category.images.length === 0) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-brand-black" aria-hidden="true">
        <span className="border border-white/20 px-4 py-3 text-3xl font-black uppercase tracking-[0.2em] text-white/30">
          {category.name.slice(0, 2)}
        </span>
      </div>
    );
  }

  const nextIndex = (activeIndex + 1) % category.images.length;
  const renderedIndexes = [...new Set([previousIndex, activeIndex, nextIndex].filter((index): index is number => index !== null))];
  return renderedIndexes.map((index) => (
    <Image
      key={category.images[index]}
      src={category.images[index]}
      alt=""
      fill
      className={`object-cover transition-transform duration-1000 ease-out ${index === activeIndex ? "z-10 scale-100 opacity-100" : "z-0 scale-105 opacity-0"}`}
      sizes="(max-width: 640px) 50vw, 25vw"
      aria-hidden="true"
      loading="lazy"
    />
  ));
}

export default function CategoryGrid({ categories }: { categories: HomepageCategory[] }) {
  return (
    <section className="bg-white py-16 border-t border-gray-100">
      <div className="container-store">
        <ScrollReveal className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-brand-black mb-1">
              New arrivals by department
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold uppercase text-brand-black tracking-tight leading-tight" style={{ fontFamily: "var(--font-display)", letterSpacing: "-0.02em" }}>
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

        <ScrollReveal stagger className="grid auto-rows-[250px] grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4">
          {categories.map((cat, i) => (
            <div key={cat.id} className={i === 0 ? "sm:col-span-2 sm:row-span-2" : ""}>
              <Link href={`/category/${cat.slug}`} className="group relative overflow-hidden block h-full rounded-xl border border-gray-200 bg-white transition-shadow duration-300 hover:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.10)]">
                <CategoryMedia category={cat} />
                <div className="absolute inset-0 bg-white/60 group-hover:bg-white/40 transition-[background-color] duration-500" />
                <div className="absolute inset-x-0 bottom-0 p-5">
                  <div className="mb-2 h-0.5 w-8 bg-brand-black transition-[width] duration-300 group-hover:w-16" />
                  <span className="block text-brand-black font-black text-xl uppercase tracking-wider drop-shadow-sm" style={{ fontFamily: "var(--font-display)" }}>
                    {cat.name}
                  </span>
                  <span className="block text-gray-500 text-[11px] font-semibold tracking-wider mt-1 uppercase group-hover:text-brand-pink transition-colors duration-200">
                    {cat.homepageLabel || `Shop ${cat.name}`} →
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
