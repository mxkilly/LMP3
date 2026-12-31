"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowRight, ArrowUpRight, Search, X } from "lucide-react";
import Image from "next/image";
import { CloseOnNavigation, MenuLink as Link } from "./DepartmentContext";
import { formatPrice } from "@/lib/utils";
import { RECENTLY_VIEWED_KEY, recentProductIds } from "@/lib/productDiscovery.client";
import type { StorefrontNavigationItem } from "@/lib/storefrontNavigation";
import { EDIT_TITLES } from "@/lib/styleEdits";
import { editTitle } from "./DepartmentEdit";

type SearchProduct = { id: string; name: string; slug: string; price: number; images: { url: string }[] };
type SearchResponse = { products: SearchProduct[]; total: number };

function ProductLinks({ products }: { products: SearchProduct[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {products.map(p => (
        <Link key={p.id} href={`/product/${p.slug}`} className="group flex items-center gap-4">
          {p.images[0] && <Image src={p.images[0].url} alt="" width={72} height={90} className="h-[90px] w-[72px] shrink-0 bg-stone-100 object-cover object-top" />}
          <div className="text-sm">
            <p className="line-clamp-2 font-semibold group-hover:underline">{p.name}</p>
            <p className="mt-1 text-xs font-bold text-[#831744]">{formatPrice(p.price)}</p>
          </div>
        </Link>
      ))}
    </div>
  );
}

function RecentProducts() {
  const [products, setProducts] = useState<SearchProduct[]>([]);
  useEffect(() => {
    const ids = recentProductIds().slice(0, 6);
    if (!ids.length) return;
    const controller = new AbortController();
    fetch(`/api/products?ids=${encodeURIComponent(ids.join(","))}`, { signal: controller.signal })
      .then(response => response.ok ? response.json() : { products: [] })
      .then(data => { if (!controller.signal.aborted) setProducts(data.products); })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  if (!products.length) return null;
  return (
    <section className="mb-7">
      <div className="flex items-baseline justify-between">
        <h3 className={editTitle}>Recently viewed</h3>
        <button type="button" className="min-h-11 text-xs font-semibold underline underline-offset-4" onClick={() => {
          localStorage.removeItem(RECENTLY_VIEWED_KEY);
          window.dispatchEvent(new Event(RECENTLY_VIEWED_KEY));
          setProducts([]);
        }}>Clear history</button>
      </div>
      <ProductLinks products={products} />
    </section>
  );
}

function Suggestions({ categories }: { categories: StorefrontNavigationItem[] }) {
  const occasions = Array.from(new Set(categories.flatMap(c => c.edit?.occasions ?? [])));
  const photos = categories.flatMap(c => {
    const image = c.image || c.edit?.picks[0]?.image;
    return image && !c.special ? [{ ...c, image }] : [];
  }).slice(0, 6);
  return (
    <>
      <RecentProducts />
      <div className="mb-6 flex flex-wrap gap-2">
        {[{ name: "New arrivals", href: "/shop?sort=newest" }, ...occasions.map(key => ({
          name: EDIT_TITLES[key], href: `/shop?occasion=${key}`,
        }))].map(link => (
          <Link key={link.href} href={link.href} className="flex min-h-11 items-center gap-3 rounded-full bg-[#fff1f6] px-4 text-xs font-bold text-[#75143e] hover:bg-[#fbdce9]">
            {link.name} <ArrowUpRight size={14} aria-hidden />
          </Link>
        ))}
      </div>
      <h3 className={editTitle}>Shop departments</h3>
      <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-6">
        {photos.map(c => (
          <Link key={c.id} href={c.href} className="group">
            <div className="relative aspect-[4/5] overflow-hidden bg-stone-100">
              <Image src={c.image} fill alt="" sizes="(max-width:640px) 45vw, 210px" className="object-cover object-top transition-transform duration-300 motion-safe:group-hover:scale-105" />
            </div>
            <span className="mt-2 flex items-center justify-between text-sm font-bold group-hover:underline">{c.name}<ArrowUpRight size={16} aria-hidden /></span>
          </Link>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-6 text-sm font-semibold">
        {categories.filter(c => !photos.some(p => p.id === c.id)).map(c => (
          <Link key={c.id} href={c.href} className="py-3 hover:underline">{c.name}</Link>
        ))}
        <Link className="py-3 underline underline-offset-4" href="/shop">Shop all</Link>
      </div>
    </>
  );
}

function SearchPanel({ categories, onClose }: { categories: StorefrontNavigationItem[]; onClose: () => void }) {
  const [input, setInput] = useState("");
  const query = input.trim();
  const [response, setResponse] = useState<SearchResponse | "error" | null>(null);
  const router = useRouter();
  const href = `/search?q=${encodeURIComponent(query)}`;

  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const result = await fetch(`/api/products?search=${encodeURIComponent(query)}&limit=6`, { signal: controller.signal });
        if (!result.ok) throw new Error("Search unavailable");
        const data = await result.json();
        if (!controller.signal.aborted) setResponse(data);
      } catch {
        if (!controller.signal.aborted) setResponse("error");
      }
    }, 240);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  return (
    <CloseOnNavigation close={onClose}>
      <div className="sticky top-0 z-10 bg-brand-black text-white">
        <div className="container-store flex items-center gap-3 py-3 sm:py-5">
          <form className="flex min-w-0 flex-1 items-center gap-3 border-b border-white/50 focus-within:border-brand-gold" role="search"
            onSubmit={event => { event.preventDefault(); if (query) { router.push(href); onClose(); } }}>
            <input type="search" value={input} maxLength={100} aria-label="Search products" placeholder="Search styles, colours, fabrics…"
              className="h-12 min-w-0 flex-1 bg-transparent text-base text-white outline-none placeholder:text-white/70 sm:text-xl"
              onChange={event => { if (event.target.value.trim() !== query) setResponse(null); setInput(event.target.value); }} />
            <button type="submit" className="grid size-11 shrink-0 place-items-center" aria-label="Submit search"><Search size={21} /></button>
          </form>
          <Dialog.Close className="grid size-11 shrink-0 place-items-center" aria-label="Close search"><X size={23} /></Dialog.Close>
        </div>
      </div>
      <div className="container-store py-6 sm:py-8">
        {query && <div role="status" className="mb-6 text-sm">
          {response === null ? "Searching…" : response === "error" ? "Search is unavailable. Please try again." :
            response.total ? <>
              <h3 className={editTitle}>{response.total} {response.total === 1 ? "match" : "matches"}</h3>
              <ProductLinks products={response.products} />
              <Link className="mt-5 inline-flex min-h-11 items-center gap-4 bg-[#431127] px-5 text-sm font-bold text-white" href={href}>
                View all results <ArrowRight size={17} aria-hidden />
              </Link>
            </> : <>No matches for “{query}”. Try fewer words or browse a department.</>}
        </div>}
        {(!query || response === "error" || response?.total === 0) && <Suggestions categories={categories} />}
      </div>
    </CloseOnNavigation>
  );
}

export default function SearchOverlay({ open, categories, onClose }: {
  open: boolean; categories: StorefrontNavigationItem[]; onClose: () => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={value => { if (!value) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[200] bg-black/60" />
        <Dialog.Content aria-describedby={undefined}
          onCloseAutoFocus={event => { event.preventDefault(); document.querySelector<HTMLButtonElement>('header button[aria-label="Search"]')?.focus(); }}
          className="fixed inset-x-0 top-0 z-[201] max-h-[94dvh] overflow-y-auto overscroll-contain bg-white text-brand-black shadow-xl">
          <Dialog.Title className="sr-only">Search LAMPSI</Dialog.Title>
          <SearchPanel categories={categories} onClose={onClose} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
