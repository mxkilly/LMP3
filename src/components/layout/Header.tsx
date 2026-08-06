"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, ShoppingBag, Heart, User, Menu, X, ChevronDown } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import SearchOverlay from "@/components/layout/SearchOverlay";
import { usePublicSettings } from "@/hooks/usePublicSettings";

const NAV_CATEGORIES = [
  { label: "Women",  href: "/category/women",           sub: ["Dresses", "Tops", "Jeans", "Sets", "Party Wear"] },
  { label: "Curve+", href: "/category/curve-plus",      sub: ["Dresses", "Tops", "Jeans", "Sets"] },
  { label: "Men",    href: "/category/men",             sub: ["Shirts", "Trousers", "Streetwear", "Suits"] },
  { label: "Kids",   href: "/category/kids",            sub: ["Boys", "Girls", "Babies"] },
  { label: "Shoes",  href: "/category/shoes",           sub: [] },
  { label: "Bags",   href: "/category/bags",            sub: [] },
  { label: "Ankara", href: "/category/ankara-inspired", sub: [] },
  { label: "SALE",   href: "/category/sale",            sub: [], pink: true },
];

export default function Header() {
  const [mobileOpen, setMobileOpen]   = useState(false);
  const [scrolled, setScrolled]       = useState(false);
  const [searchOpen, setSearchOpen]   = useState(false);
  const { totalItems }                = useCart();
  const { count: wishlistCount }      = useWishlist();
  const headerRef = useRef<HTMLElement>(null);
  const settings = usePublicSettings();
  const logo = settings.logo_dark_url || settings.logo_url || "/brand/lampsi-logo.png";

  // Float effect: glass + gold underline when scrolled, always visible
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      ref={headerRef}
      className={`fixed top-0 left-0 right-0 z-50 w-full text-white transition-all duration-300 ${
        scrolled
          ? "bg-brand-black/95 backdrop-blur-md shadow-[0_2px_24px_rgba(0,0,0,0.8)] border-b border-brand-gold/20"
          : "bg-brand-black"
      }`}
    >
      <div className="container-store">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Mobile menu toggle */}
          <button
            className="lg:hidden p-2 -ml-2 cursor-pointer hover:text-brand-pink transition-colors"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={24} />
          </button>

          {/* Logo */}
          <Link
            href="/"
            className="flex-shrink-0 transition-opacity hover:opacity-85"
            aria-label={`${settings.site_name} home`}
          >
            <Image src={logo} alt={settings.site_name} width={210} height={70} className="h-9 w-auto object-contain" priority unoptimized={logo.startsWith("http")} />
          </Link>

          {/* Desktop nav */}
          <nav className="hidden lg:flex items-center gap-0">
            {NAV_CATEGORIES.map((cat) => (
              <div key={cat.href} className="relative group">
                <Link
                  href={cat.href}
                  className={`flex items-center gap-0.5 px-3 py-5 text-[11px] font-bold uppercase tracking-[0.12em] transition-colors ${
                    cat.pink ? "text-brand-pink hover:text-white" : "text-white/80 hover:text-white"
                  }`}
                >
                  {cat.label}
                  {cat.sub.length > 0 && <ChevronDown size={11} className="opacity-60" />}
                </Link>
                {cat.sub.length > 0 && (
                  <div className="nav-dropdown absolute top-full left-0 bg-brand-black border-t-2 border-brand-pink/60 min-w-[190px] py-2 z-50 shadow-[0_8px_32px_rgba(0,0,0,0.7)]">
                    {cat.sub.map((s) => (
                      <Link
                        key={s}
                        href={`${cat.href}?sub=${s.toLowerCase()}`}
                        className="block px-5 py-2.5 text-[11px] font-medium text-white/60 hover:text-white hover:bg-white/6 hover:pl-7 transition-all duration-150 uppercase tracking-wide"
                      >
                        {s}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-0.5">
            <button
              onClick={() => setSearchOpen(true)}
              className="p-2.5 hover:text-brand-pink transition-colors cursor-pointer"
              aria-label="Search"
            >
              <Search size={20} />
            </button>

            <Link href="/wishlist" className="relative p-2.5 hover:text-brand-pink transition-colors" aria-label="Wishlist">
              <Heart size={20} />
              {wishlistCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand-pink text-[10px] font-bold">
                  {wishlistCount}
                </span>
              )}
            </Link>

            <Link href="/account" className="hidden sm:block p-2.5 hover:text-brand-pink transition-colors" aria-label="Account">
              <User size={20} />
            </Link>

            <Link href="/cart" className="relative p-2.5 hover:text-brand-pink transition-colors" aria-label="Cart">
              <ShoppingBag size={20} />
              {totalItems > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand-pink text-[10px] font-bold">
                  {totalItems > 9 ? "9+" : totalItems}
                </span>
              )}
            </Link>
          </div>
        </div>
      </div>

      {/* Search overlay */}
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Gold accent line when scrolled */}
      {scrolled && (
        <div className="h-px bg-gradient-to-r from-transparent via-brand-gold/40 to-transparent" />
      )}

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="absolute left-0 top-0 h-full w-80 max-w-[85vw] bg-brand-black overflow-y-auto animate-slide-in border-r border-white/10">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <Image src={logo} alt={settings.site_name} width={180} height={60} className="h-9 w-auto object-contain" unoptimized={logo.startsWith("http")} />
              <button onClick={() => setMobileOpen(false)} className="cursor-pointer text-white hover:text-brand-pink transition-colors">
                <X size={24} />
              </button>
            </div>
            <nav className="p-4">
              {NAV_CATEGORIES.map((cat) => (
                <Link
                  key={cat.href}
                  href={cat.href}
                  onClick={() => setMobileOpen(false)}
                  className={`block py-3.5 text-sm font-bold uppercase tracking-[0.12em] border-b border-white/10 transition-colors ${
                    cat.pink ? "text-brand-pink" : "text-white/80 hover:text-white"
                  }`}
                >
                  {cat.label}
                </Link>
              ))}
              <div className="mt-6 space-y-3">
                <Link href="/account"  onClick={() => setMobileOpen(false)} className="block py-2 text-sm text-white/60 hover:text-white transition-colors">My Account</Link>
                <Link href="/wishlist" onClick={() => setMobileOpen(false)} className="block py-2 text-sm text-white/60 hover:text-white transition-colors">
                  Wishlist {wishlistCount > 0 && `(${wishlistCount})`}
                </Link>
                <Link href="/track/search" onClick={() => setMobileOpen(false)} className="block py-2 text-sm text-white/60 hover:text-white transition-colors">Track Order</Link>
                <Link href="/contact"  onClick={() => setMobileOpen(false)} className="block py-2 text-sm text-white/60 hover:text-white transition-colors">Contact / Support</Link>
              </div>
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}
