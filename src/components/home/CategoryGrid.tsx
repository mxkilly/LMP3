"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "motion/react";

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
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (category.images.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const interval = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % category.images.length);
    }, 4000);
    return () => window.clearInterval(interval);
  }, [category.images]);

  if (category.images.length === 0) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-neutral-900" aria-hidden="true">
        <span className="border border-white/20 px-4 py-3 text-3xl font-black uppercase tracking-[0.2em] text-white/20">
          {category.name.slice(0, 2)}
        </span>
      </div>
    );
  }

  return category.images.map((src, index) => (
    <Image
      key={src}
      src={src}
      alt=""
      fill
      className={`object-cover transition-[opacity,transform] duration-700 ${
        index === activeIndex ? "scale-100 opacity-100" : "scale-105 opacity-0"
      }`}
      sizes="(max-width: 640px) 50vw, 25vw"
      aria-hidden="true"
    />
  ));
}

export default function CategoryGrid({ categories }: { categories: HomepageCategory[] }) {
  return (
    <section className="bg-black py-10">
      <div className="container-store">
        <div className="flex items-end justify-between mb-6">
          <h2
            className="text-2xl sm:text-3xl font-black uppercase text-white"
            style={{ fontFamily: "var(--font-syne)", letterSpacing: "-0.02em" }}
          >
            Shop by Category
          </h2>
          <Link
            href="/shop"
            className="text-[11px] font-bold uppercase tracking-widest text-brand-pink hover:text-white transition-colors"
          >
            View All →
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 auto-rows-[200px]">
          {categories.map((cat, i) => (
            <motion.div
              key={cat.id}
              initial={{ opacity: 0, scale: 0.96 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.4, delay: i * 0.07 }}
              className={i === 0 ? "sm:col-span-2 sm:row-span-2" : ""}
            >
              <Link
                href={`/category/${cat.slug}`}
                className="group relative overflow-hidden block h-full bg-gray-900"
              >
                <CategoryMedia category={cat} />
                <div className="absolute inset-0 bg-black/30 group-hover:bg-black/50 transition-colors duration-300" />
                <div className="absolute inset-x-0 bottom-0 p-4">
                  <div className="w-6 h-0.5 bg-brand-pink mb-2 transition-all duration-300 group-hover:w-12" />
                  <span className="block text-white font-black text-lg uppercase tracking-wider drop-shadow-sm" style={{ fontFamily: "var(--font-syne)" }}>
                    {cat.name}
                  </span>
                  <span className="block text-white/60 text-[11px] font-semibold tracking-wider mt-0.5 uppercase group-hover:text-brand-pink transition-colors duration-200">
                    {cat.homepageLabel || `Shop ${cat.name}`} →
                  </span>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
