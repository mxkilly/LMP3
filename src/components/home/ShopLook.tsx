"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { formatPrice } from "@/lib/utils";

export type LookSlide = {
  title: string;
  occasion: string;
  pieces: { name: string; slug: string; image: string; price: number }[];
};

export default function ShopLook({ looks }: { looks: LookSlide[] }) {
  const [index, setIndex] = useState(0);
  const look = looks[index] ?? looks[0];
  const [lead, ...extras] = look.pieces;
  return (
    <section className="bg-brand-black text-white" aria-label="Shop the look" aria-roledescription="carousel">
      <div className="mx-auto grid max-w-[100rem] md:grid-cols-2">
        <div className="relative min-w-0">
          <Link href={`/product/${lead.slug}`} className="group relative block h-[clamp(20rem,47svh,34rem)] overflow-hidden bg-neutral-900 md:h-full md:min-h-[32rem] lg:min-h-[min(48vw,43rem)]">
            <Image key={lead.image} src={lead.image} fill loading="eager" fetchPriority="high" alt={lead.name} className="object-cover object-top transition-transform duration-700 motion-safe:group-hover:scale-[1.025]" sizes="(min-width:768px) 50vw, 100vw" />
            <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/80 to-transparent px-5 pb-5 pt-20 text-white sm:px-8">
              <span className="text-sm font-semibold">{lead.name}<span className="mt-1 block text-xs">{formatPrice(lead.price)}</span></span>
              <ArrowUpRight size={22} aria-hidden="true" />
            </span>
          </Link>
        </div>
        <div className="flex min-w-0 flex-col justify-center px-5 py-5 md:px-[4vw] md:py-10 xl:px-20">
          <div className="flex items-center justify-between gap-2 pr-12 md:pr-0">
            <p className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[.22em] text-brand-gold">
              <span className="hidden h-px w-7 bg-brand-gold sm:block" /> The lookbook
            </p>
            {looks.length > 1 && <div className="flex items-center">
              <button type="button" aria-label="Previous look" onClick={() => setIndex((index + looks.length - 1) % looks.length)} className="grid h-11 w-11 place-items-center hover:text-brand-gold"><ArrowLeft size={18} /></button>
              <span className="whitespace-nowrap text-xs tabular-nums max-[370px]:sr-only">{index + 1} / {looks.length}</span>
              <button type="button" aria-label="Next look" onClick={() => setIndex((index + 1) % looks.length)} className="grid h-11 w-11 place-items-center hover:text-brand-gold"><ArrowRight size={18} /></button>
            </div>}
          </div>
          <h1 aria-live="polite" className="my-4 text-[clamp(1.65rem,6.5vw,3.8rem)] font-extrabold uppercase leading-[1.04] tracking-tight text-white md:my-7 md:text-[clamp(1.85rem,3.6vw,3.8rem)]">{look.title}</h1>
          <Link href={`/shop?occasion=${encodeURIComponent(look.occasion)}`} className="btn-sweep btn-sweep-right btn-sweep-pink inline-flex min-h-12 items-center justify-between gap-6 self-start bg-white px-5 text-xs font-bold uppercase tracking-widest text-black">
            Shop the edit <ArrowRight size={17} aria-hidden="true" />
          </Link>
          <div className="mt-6 border-t border-white/20 pt-4 md:mt-10 md:pt-6">
            <h2 className="mb-3 text-[10px] font-bold uppercase tracking-[.18em] text-white/75">Wear it with</h2>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-1 xl:grid-cols-2">
              {extras.map(item => (
                <Link key={item.slug} href={`/product/${item.slug}`} className="group flex min-w-0 items-center gap-2 sm:gap-3">
                  <Image src={item.image} width={76} height={94} alt="" className="h-16 w-12 shrink-0 object-cover sm:h-20 sm:w-16" />
                  <span className="min-w-0 text-xs"><span className="line-clamp-2 group-hover:underline">{item.name}</span><strong className="mt-1 block">{formatPrice(item.price)}</strong></span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
