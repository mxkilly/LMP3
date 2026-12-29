"use client";

import Link from "next/link";
import { motion } from "motion/react";

interface PromoBannerProps {
  title: string;
  subtitle: string;
  bg: string;
  href: string;
  light?: boolean;
}

export default function PromoBanner({
  title,
  subtitle,
  bg,
  href,
  light,
}: PromoBannerProps) {
  return (
    <section className={`${bg} py-10 relative overflow-hidden`}>
      {/* Subtle glassmorphism overlay pattern */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-8 -right-8 h-40 w-40 rounded-full bg-white/5" />
        <div className="absolute bottom-0 left-1/4 h-24 w-24 rounded-full bg-white/5" />
      </div>

      <div className="container-store relative flex flex-col sm:flex-row items-center justify-between gap-4">
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <h2
            className={`text-2xl sm:text-3xl font-black uppercase ${
              light ? "text-brand-black" : "text-white"
            }`}
          >
            {title}
          </h2>
          <p
            className={`text-sm mt-1 ${
              light ? "text-brand-black/70" : "text-white/70"
            }`}
          >
            {subtitle}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 24 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          <Link
            href={href}
            className={`inline-block whitespace-nowrap px-8 py-3.5 text-sm font-bold uppercase tracking-widest transition-colors ${
              light
                ? "bg-brand-black text-white hover:bg-white hover:text-brand-black"
                : "bg-white text-brand-black hover:bg-brand-black hover:text-white"
            }`}
          >
            Shop Now
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
