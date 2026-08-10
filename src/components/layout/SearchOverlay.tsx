"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { X, Search, TrendingUp } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { formatPrice } from "@/lib/utils";

interface SearchResult {
  id: string;
  name: string;
  slug: string;
  price: number;
  comparePrice: number | null;
  images: { url: string }[];
  category: { name: string };
}

interface SearchOverlayProps {
  open: boolean;
  onClose: () => void;
}

const TABS = ["Women", "Men", "Curve+", "Kids", "Shoes", "Ankara", "Sale"];

const HOT_SEARCHES = [
  "ankara dress", "bodycon", "two piece set", "jumpsuit",
  "party wear", "kente styles", "lace dress", "streetwear",
  "wedding guest", "mini skirt",
];

const TOP_SEARCHES = [
  { rank: 1, label: "Dresses",      img: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=80&h=80&fit=crop&auto=format&q=75" },
  { rank: 2, label: "Matching Sets", img: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=80&h=80&fit=crop&auto=format&q=75" },
  { rank: 3, label: "Jumpsuits",    img: "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=80&h=80&fit=crop&auto=format&q=75" },
  { rank: 4, label: "Ankara Tops",  img: "https://images.unsplash.com/photo-1469334031218-e382a71b716b?w=80&h=80&fit=crop&auto=format&q=75" },
];

const TRENDING = [
  { rank: 1, label: "Satin Gowns",     img: "https://images.unsplash.com/photo-1566479179817-4f0c84eb1cf2?w=80&h=80&fit=crop&auto=format&q=75" },
  { rank: 2, label: "Cargo Pants",     img: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=80&h=80&fit=crop&auto=format&q=75" },
  { rank: 3, label: "Crop Tops",       img: "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=80&h=80&fit=crop&auto=format&q=75" },
  { rank: 4, label: "Wide-Leg Jeans",  img: "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=80&h=80&fit=crop&auto=format&q=75" },
];

const OCCASIONS = [
  { rank: 1, label: "Graduation",   img: "https://images.unsplash.com/photo-1553361371-9b22f78e8b1d?w=80&h=80&fit=crop&auto=format&q=75" },
  { rank: 2, label: "Date Night",   img: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=80&h=80&fit=crop&auto=format&q=75" },
  { rank: 3, label: "Church Looks", img: "https://images.unsplash.com/photo-1548438294-1ad5d5f4f063?w=80&h=80&fit=crop&auto=format&q=75" },
  { rank: 4, label: "Club Ready",   img: "https://images.unsplash.com/photo-1551803091-e20673f15770?w=80&h=80&fit=crop&auto=format&q=75" },
];

export default function SearchOverlay({ open, onClose }: SearchOverlayProps) {
  const [query, setQuery]         = useState("");
  const [activeTab, setActiveTab] = useState("Women");
  const [results, setResults]     = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const debounceRef               = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef                  = useRef<HTMLInputElement>(null);
  const router                    = useRouter();

  const doSearch = useCallback((q: string) => {
    if (!q.trim()) { setResults([]); return; }
    setSearching(true);
    fetch(`/api/products?q=${encodeURIComponent(q.trim())}&limit=6`)
      .then((r) => r.json())
      .then(({ products }) => setResults(products || []))
      .catch(() => setResults([]))
      .finally(() => setSearching(false));
  }, []);

  function handleQueryChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setQuery(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!val.trim()) { setResults([]); return; }
    debounceRef.current = setTimeout(() => doSearch(val), 280);
  }

  useEffect(() => {
    let focusTimer: ReturnType<typeof setTimeout> | undefined;
    if (open) {
      focusTimer = setTimeout(() => inputRef.current?.focus(), 80);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      if (focusTimer) clearTimeout(focusTimer);
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  function handleSearch(e?: React.FormEvent) {
    e?.preventDefault();
    const q = query.trim();
    if (!q) return;
    router.push(`/search?q=${encodeURIComponent(q)}`);
    onClose();
    setQuery("");
  }

  function goToCategory(cat: string) {
    router.push(`/category/${cat.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`);
    onClose();
  }

  function goToSearch(term: string) {
    router.push(`/search?q=${encodeURIComponent(term)}`);
    onClose();
    setQuery("");
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[200] flex flex-col" role="dialog" aria-modal="true" aria-label="Search">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} />

      {/* Panel */}
      <div className="relative search-overlay-enter bg-[#111111] border-b border-white/10 w-full shadow-2xl">
        {/* Search bar row */}
        <div className="container-store py-5 flex items-center gap-4">
          <Search size={20} className="text-white/40 flex-shrink-0" />
          <form onSubmit={handleSearch} className="flex-1">
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={handleQueryChange}
              placeholder="Search products…"
              className="w-full bg-transparent text-white text-xl font-medium placeholder-white/25 outline-none"
              style={{ fontFamily: "var(--font-syne)" }}
            />
          </form>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-white/40 hover:text-white transition-colors cursor-pointer flex-shrink-0"
            aria-label="Close search"
          >
            <X size={22} />
          </button>
        </div>

        {/* Category tabs */}
        <div className="border-t border-white/8">
          <div className="container-store flex gap-0 overflow-x-auto scrollbar-hide">
            {TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => { setActiveTab(tab); goToCategory(tab); }}
                className={`flex-shrink-0 px-5 py-3 text-[11px] font-bold uppercase tracking-[0.18em] border-b-2 transition-colors cursor-pointer ${
                  activeTab === tab
                    ? "border-brand-pink text-white"
                    : "border-transparent text-white/40 hover:text-white/80"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="container-store py-6 pb-8">

          {/* Live results — shown when user types */}
          {query.trim() && (
            <div className="mb-7">
              {searching ? (
                <div className="flex items-center gap-2 text-white/40 text-xs py-2">
                  <div className="h-3.5 w-3.5 border-2 border-white/30 border-t-white/70 rounded-full animate-spin" />
                  Searching…
                </div>
              ) : results.length > 0 ? (
                <>
                  <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/30 mb-3">
                    Results for &ldquo;{query}&rdquo;
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {results.map((p) => (
                      <Link
                        key={p.id}
                        href={`/product/${p.slug}`}
                        onClick={() => { onClose(); setQuery(""); setResults([]); }}
                        className="flex gap-3 group hover:bg-white/5 p-2 -m-2 transition-colors"
                      >
                        <div className="relative w-12 h-14 flex-shrink-0 overflow-hidden bg-white/8">
                          {p.images[0] && (
                            <Image
                              src={p.images[0].url}
                              alt={p.name}
                              fill
                              className="object-cover"
                              sizes="48px"
                            />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-white/80 group-hover:text-white transition-colors leading-tight line-clamp-2">
                            {p.name}
                          </p>
                          <p className="text-[10px] text-white/40 mt-0.5">{p.category.name}</p>
                          <p className="text-xs font-bold text-brand-gold mt-0.5">
                            {formatPrice(p.price)}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleSearch}
                    className="mt-4 text-xs text-brand-pink hover:text-white transition-colors cursor-pointer underline"
                  >
                    See all results for &ldquo;{query}&rdquo; →
                  </button>
                </>
              ) : (
                <div className="text-white/40 text-xs py-2">
                  No results found for &ldquo;{query}&rdquo;. Try a different search.
                </div>
              )}
            </div>
          )}

          {/* Hot Searches + editorial content — hidden when user is typing */}
          {!query.trim() && (
            <>
              <div className="mb-7">
                <div className="flex items-center gap-2 mb-3">
                  <TrendingUp size={13} className="text-brand-pink" />
                  <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/40">Hot Searches</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {HOT_SEARCHES.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => goToSearch(term)}
                      className="cursor-pointer rounded-sm border border-white/12 bg-white/4 px-3 py-1.5 text-[11px] font-medium capitalize text-white/70 transition-[border-color,color,background-color] duration-150 hover:border-brand-pink hover:bg-brand-pink/10 hover:text-white"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3-column grid: Top Searches | Trending | Occasions */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
                {([
                  { title: "Top Searches", items: TOP_SEARCHES },
                  { title: "Trending",     items: TRENDING },
                  { title: "Occasions",    items: OCCASIONS },
                ] as const).map(({ title, items }) => (
                  <div key={title}>
                    <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/30 mb-4">{title}</p>
                    <div className="space-y-3">
                      {items.map((item) => (
                        <button
                          key={item.rank}
                          type="button"
                          onClick={() => goToSearch(item.label)}
                          className="flex items-center gap-3 w-full group cursor-pointer hover:opacity-80 transition-opacity"
                        >
                          <span className="text-[11px] font-black text-white/20 w-4 flex-shrink-0 text-right">{item.rank}</span>
                          <div className="relative w-10 h-10 flex-shrink-0 overflow-hidden bg-white/8 rounded-sm">
                            <Image
                              src={item.img}
                              alt={item.label}
                              fill
                              className="object-cover"
                              sizes="40px"
                            />
                          </div>
                          <span className="text-sm font-medium text-white/75 group-hover:text-white transition-colors text-left leading-tight">
                            {item.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
