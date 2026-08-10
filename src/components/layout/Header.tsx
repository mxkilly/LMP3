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
import type { StorefrontNavigationItem } from "@/lib/storefrontNavigation";

const primaryNavigationClass = "flex min-w-0 items-center gap-0";

function NavigationBranch({ category }: { category: StorefrontNavigationItem }) {
  return (
    <div className="group relative min-w-0">
      <Link
        href={category.href}
        title={category.name}
        className={`flex min-w-0 items-center gap-0.5 px-2.5 py-5 text-[11px] font-bold uppercase tracking-[0.1em] transition-colors xl:px-3 xl:tracking-[0.12em] ${
          category.highlighted ? "text-brand-pink hover:text-white" : "text-white/80 hover:text-white"
        }`}
      >
        <span className="max-w-20 truncate">{category.name}</span>
        {category.children.length > 0 && <ChevronDown size={11} className="flex-shrink-0 opacity-60" aria-hidden="true" />}
      </Link>
      {category.children.length > 0 && (
        <div className="nav-dropdown absolute left-0 top-full z-50 min-w-[190px] border-t-2 border-brand-pink/60 bg-brand-black py-2 shadow-[0_8px_32px_rgba(0,0,0,0.7)]">
          <Link href={category.href} className="block border-b border-white/10 px-5 py-2.5 text-[11px] font-bold uppercase tracking-wide text-white hover:bg-white/6">
            Shop All {category.name}
          </Link>
          {category.children.map((child) => (
            <Link
              key={child.id}
              href={child.href}
              className="block px-5 py-2.5 text-[11px] font-medium uppercase tracking-wide text-white/60 transition-[color,background-color,padding] duration-150 hover:bg-white/6 hover:pl-7 hover:text-white"
            >
              {child.name}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function NavigationOverflow({ categories }: { categories: StorefrontNavigationItem[] }) {
  if (categories.length === 0) return null;
  return (
    <div className="group relative">
      <button
        type="button"
        className="flex items-center gap-1 px-2.5 py-5 text-[11px] font-bold uppercase tracking-[0.1em] text-white/80 transition-colors hover:text-white xl:px-3 xl:tracking-[0.12em]"
        aria-haspopup="menu"
      >
        More <ChevronDown size={11} className="opacity-60" aria-hidden="true" />
      </button>
      <div className="nav-dropdown absolute right-0 top-full z-50 max-h-[calc(100vh-5rem)] min-w-56 overflow-y-auto overscroll-contain border-t-2 border-brand-pink/60 bg-brand-black py-2 shadow-[0_8px_32px_rgba(0,0,0,0.7)]">
        {categories.map((category) => (
          <div key={category.id} className="border-b border-white/10 last:border-b-0">
            <Link
              href={category.href}
              className={`block px-5 py-2.5 text-[11px] font-bold uppercase tracking-wide transition-colors hover:bg-white/6 ${category.highlighted ? "text-brand-pink hover:text-white" : "text-white"}`}
            >
              {category.name}
            </Link>
            {category.children.map((child) => (
              <Link key={child.id} href={child.href} className="block px-7 py-2 text-[11px] font-medium text-white/60 transition-colors hover:bg-white/6 hover:text-white">
                {child.name}
              </Link>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function DesktopNavigation({
  categories,
  directLimit,
  className,
}: {
  categories: StorefrontNavigationItem[];
  directLimit: number;
  className: string;
}) {
  const finalHighlighted = categories.length > directLimit && categories.at(-1)?.highlighted
    ? categories.at(-1) ?? null
    : null;
  const directEnd = Math.max(0, directLimit - (finalHighlighted ? 1 : 0));
  const direct = categories.slice(0, directEnd);
  const overflow = categories.slice(directEnd, finalHighlighted ? -1 : undefined);
  return (
    <nav className={`${primaryNavigationClass} ${className}`} aria-label="Primary navigation">
      {direct.map((category) => <NavigationBranch key={category.id} category={category} />)}
      <NavigationOverflow categories={overflow} />
      {finalHighlighted && <NavigationBranch category={finalHighlighted} />}
    </nav>
  );
}

export default function Header({ categories }: { categories: StorefrontNavigationItem[] }) {
  const [mobileOpen, setMobileOpen]   = useState(false);
  const [expandedCategoryId, setExpandedCategoryId] = useState<string | null>(null);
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

          {/* Desktop navigation uses deterministic overflow limits, avoiding layout reads. */}
          <DesktopNavigation categories={categories} directLimit={5} className="hidden lg:flex xl:hidden" />
          <DesktopNavigation categories={categories} directLimit={7} className="hidden xl:flex" />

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
              {categories.map((cat) => cat.children.length > 0 ? (
                <div key={cat.id} className="border-b border-white/10">
                  <button
                    type="button"
                    onClick={() => setExpandedCategoryId((current) => current === cat.id ? null : cat.id)}
                    className={`flex w-full items-center justify-between py-3.5 text-left text-sm font-bold uppercase tracking-[0.12em] ${cat.highlighted ? "text-brand-pink" : "text-white/80"}`}
                    aria-expanded={expandedCategoryId === cat.id}
                    aria-controls={`mobile-category-${cat.id}`}
                  >
                    {cat.name}
                    <ChevronDown size={15} className={`transition-transform ${expandedCategoryId === cat.id ? "rotate-180" : ""}`} />
                  </button>
                  {expandedCategoryId === cat.id && (
                    <div id={`mobile-category-${cat.id}`} className="pb-3 pl-3">
                      <Link href={cat.href} onClick={closeMobileMenu} className="block py-2 text-xs font-bold uppercase tracking-wide text-white">
                        Shop All {cat.name}
                      </Link>
                      {cat.children.map((child) => (
                        <Link key={child.id} href={child.href} onClick={closeMobileMenu} className="block py-2 text-sm text-white/60 hover:text-white">
                          {child.name}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  key={cat.id}
                  href={cat.href}
                  onClick={closeMobileMenu}
                  className={`block border-b border-white/10 py-3.5 text-sm font-bold uppercase tracking-[0.12em] transition-colors ${
                    cat.highlighted ? "text-brand-pink" : "text-white/80 hover:text-white"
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
