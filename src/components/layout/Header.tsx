"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import * as Dialog from "@radix-ui/react-dialog";
import { Search, ShoppingBag, Heart, User, Menu, X, ChevronDown } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import SearchOverlay from "@/components/layout/SearchOverlay";
import { usePublicSettings } from "@/hooks/usePublicSettings";

interface NavigationCategory {
  id: string;
  name: string;
  slug: string;
  children: NavigationCategory[];
}

function subcategoryHref(parent: NavigationCategory, child: NavigationCategory) {
  const subcategory = child.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return `/category/${parent.slug}?sub=${encodeURIComponent(subcategory)}`;
}

export default function Header({ categories }: { categories: NavigationCategory[] }) {
  const [mobileOpen, setMobileOpen]   = useState(false);
  const [expandedCategoryId, setExpandedCategoryId] = useState<string | null>(null);
  const [scrolled, setScrolled]       = useState(false);
  const [searchOpen, setSearchOpen]   = useState(false);
  const { totalItems }                = useCart();
  const { count: wishlistCount }      = useWishlist();
  const headerRef = useRef<HTMLElement>(null);
  const settings = usePublicSettings();
  const logo = settings.logo_dark_url || settings.logo_url || "/brand/lampsi-logo.png";
  const saleCategory = categories.find((category) => category.slug === "sale");
  const navCategories = saleCategory
    ? categories
    : [...categories, { id: "special-sale", name: "Sale", slug: "sale", children: [] }];

  // Float effect: glass + gold underline when scrolled, always visible
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function closeMobileMenu() {
    setMobileOpen(false);
    setExpandedCategoryId(null);
  }

  return (
    <Dialog.Root
      open={mobileOpen}
      onOpenChange={(open) => {
        setMobileOpen(open);
        if (!open) setExpandedCategoryId(null);
      }}
    >
      <header
        ref={headerRef}
        className={`fixed top-0 left-0 right-0 z-50 w-full text-white transition-[background-color,box-shadow,border-color] duration-300 ${
          scrolled
            ? "bg-brand-black/95 backdrop-blur-md shadow-[0_2px_24px_rgba(0,0,0,0.8)] border-b border-brand-gold/20"
            : "bg-brand-black"
        }`}
      >
      <div className="container-store">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Mobile menu toggle */}
          <Dialog.Trigger asChild>
            <button
              className="lg:hidden p-2 -ml-2 cursor-pointer hover:text-brand-pink transition-colors"
              aria-label="Open menu"
              aria-expanded={mobileOpen}
            >
              <Menu size={24} />
            </button>
          </Dialog.Trigger>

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
            {navCategories.map((cat) => (
              <div key={cat.id} className="relative group">
                <Link
                  href={`/category/${cat.slug}`}
                  className={`flex items-center gap-0.5 px-3 py-5 text-[11px] font-bold uppercase tracking-[0.12em] transition-colors ${
                    cat.slug === "sale" ? "text-brand-pink hover:text-white" : "text-white/80 hover:text-white"
                  }`}
                >
                  {cat.name}
                  {cat.children.length > 0 && <ChevronDown size={11} className="opacity-60" />}
                </Link>
                {cat.children.length > 0 && (
                  <div className="nav-dropdown absolute top-full left-0 bg-brand-black border-t-2 border-brand-pink/60 min-w-[190px] py-2 z-50 shadow-[0_8px_32px_rgba(0,0,0,0.7)]">
                    <Link
                      href={`/category/${cat.slug}`}
                      className="block border-b border-white/10 px-5 py-2.5 text-[11px] font-bold uppercase tracking-wide text-white hover:bg-white/6"
                    >
                      Shop All {cat.name}
                    </Link>
                    {cat.children.map((child) => (
                      <Link
                        key={child.id}
                        href={subcategoryHref(cat, child)}
                        className="block px-5 py-2.5 text-[11px] font-medium text-white/60 hover:text-white hover:bg-white/6 hover:pl-7 transition-[color,background-color,padding] duration-150 uppercase tracking-wide"
                      >
                        {child.name}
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
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm lg:hidden" />
        <Dialog.Content className="fixed left-0 top-0 z-50 h-full w-80 max-w-[85vw] overflow-y-auto border-r border-white/10 bg-brand-black animate-slide-in lg:hidden">
            <Dialog.Title className="sr-only">Store navigation</Dialog.Title>
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <Image src={logo} alt={settings.site_name} width={180} height={60} className="h-9 w-auto object-contain" unoptimized={logo.startsWith("http")} />
              <Dialog.Close asChild>
                <button className="cursor-pointer text-white hover:text-brand-pink transition-colors" aria-label="Close menu">
                  <X size={24} />
                </button>
              </Dialog.Close>
            </div>
            <nav className="p-4">
              {navCategories.map((cat) => cat.children.length > 0 ? (
                <div key={cat.id} className="border-b border-white/10">
                  <button
                    type="button"
                    onClick={() => setExpandedCategoryId((current) => current === cat.id ? null : cat.id)}
                    className="flex w-full items-center justify-between py-3.5 text-left text-sm font-bold uppercase tracking-[0.12em] text-white/80"
                    aria-expanded={expandedCategoryId === cat.id}
                    aria-controls={`mobile-category-${cat.id}`}
                  >
                    {cat.name}
                    <ChevronDown size={15} className={`transition-transform ${expandedCategoryId === cat.id ? "rotate-180" : ""}`} />
                  </button>
                  {expandedCategoryId === cat.id && (
                    <div id={`mobile-category-${cat.id}`} className="pb-3 pl-3">
                      <Link href={`/category/${cat.slug}`} onClick={closeMobileMenu} className="block py-2 text-xs font-bold uppercase tracking-wide text-white">
                        Shop All {cat.name}
                      </Link>
                      {cat.children.map((child) => (
                        <Link key={child.id} href={subcategoryHref(cat, child)} onClick={closeMobileMenu} className="block py-2 text-sm text-white/60 hover:text-white">
                          {child.name}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  key={cat.id}
                  href={`/category/${cat.slug}`}
                  onClick={closeMobileMenu}
                  className={`block border-b border-white/10 py-3.5 text-sm font-bold uppercase tracking-[0.12em] transition-colors ${
                    cat.slug === "sale" ? "text-brand-pink" : "text-white/80 hover:text-white"
                  }`}
                >
                  {cat.name}
                </Link>
              ))}
              <div className="mt-6 space-y-3">
                <Link href="/account"  onClick={closeMobileMenu} className="block py-2 text-sm text-white/60 hover:text-white transition-colors">My Account</Link>
                <Link href="/wishlist" onClick={closeMobileMenu} className="block py-2 text-sm text-white/60 hover:text-white transition-colors">
                  Wishlist {wishlistCount > 0 && `(${wishlistCount})`}
                </Link>
                <Link href="/track/search" onClick={closeMobileMenu} className="block py-2 text-sm text-white/60 hover:text-white transition-colors">Track Order</Link>
                <Link href="/contact"  onClick={closeMobileMenu} className="block py-2 text-sm text-white/60 hover:text-white transition-colors">Contact / Support</Link>
              </div>
            </nav>
        </Dialog.Content>
      </Dialog.Portal>
      </header>
    </Dialog.Root>
  );
}
