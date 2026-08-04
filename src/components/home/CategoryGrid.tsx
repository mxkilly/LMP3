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
  homepageLabel: string | null;
  homepageSubtitle: string | null;
  homepageOrder: number;
}

// Fallback if DB has no homepage categories configured
const FALLBACK: HomepageCategory[] = [
  { id: "1", name: "Women", slug: "women", image: "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=800&h=1000&fit=crop&auto=format&q=80", homepageLabel: "Shop Women", homepageSubtitle: null, homepageOrder: 0 },
  { id: "2", name: "Men", slug: "men", image: "https://images.unsplash.com/photo-1617137968427-85924c800a22?w=600&h=500&fit=crop&auto=format&q=80", homepageLabel: "Shop Men", homepageSubtitle: null, homepageOrder: 1 },
  { id: "3", name: "Curve+", slug: "curve-plus", image: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=600&h=500&fit=crop&auto=format&q=80", homepageLabel: "Curve+ Styles", homepageSubtitle: null, homepageOrder: 2 },
  { id: "4", name: "Ankara", slug: "ankara-inspired", image: "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=600&h=500&fit=crop&auto=format&q=80", homepageLabel: "Heritage Prints", homepageSubtitle: null, homepageOrder: 3 },
  { id: "5", name: "Shoes", slug: "shoes", image: "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=600&h=500&fit=crop&auto=format&q=80", homepageLabel: "Step Up", homepageSubtitle: null, homepageOrder: 4 },
];

export default function CategoryGrid() {
  const [cats, setCats] = useState<HomepageCategory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/categories/homepage", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) {
          throw new Error("Failed to load homepage categories");
        }
        return response.json();
      })
      .then(({ categories }) => setCats(categories?.length > 0 ? categories : FALLBACK))
      .catch(() => setCats(FALLBACK))
      .finally(() => setLoading(false));
  }, []);

  const display = loading ? FALLBACK : cats;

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
          {display.map((cat, i) => (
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
                {cat.image && (
                  <Image
                    src={cat.image}
                    alt={cat.name}
                    fill
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                    sizes="(max-width: 640px) 50vw, 25vw"
                  />
                )}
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
