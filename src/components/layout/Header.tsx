"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Search,
  ShoppingBag,
  Heart,
  User,
  Menu,
  X,
  ChevronDown,
  Package,
  Pencil,
  MapPin,
  LogOut,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import SearchOverlay from "@/components/layout/SearchOverlay";
import { usePublicSettings } from "@/hooks/usePublicSettings";
import { headerLogoScale } from "@/lib/publicSettings";
import { formatPrice } from "@/lib/utils";
import { cartPreviewState, customerFirstName } from "@/lib/storefrontPreview";
import type { StorefrontNavigationItem } from "@/lib/storefrontNavigation";

const primaryNavigationClass = "flex min-w-0 items-center gap-0";

type HeaderPreview = "account" | "cart";

interface HeaderCustomer {
  id: string;
  name: string;
  email: string;
}

function DesktopActionPreview({
  id,
  label,
  open,
  onOpenChange,
  trigger,
  children,
  panelClassName,
}: {
  id: HeaderPreview;
  label: string;
  open: HeaderPreview | null;
  onOpenChange: (preview: HeaderPreview | null) => void;
  trigger: React.ReactNode;
  children: React.ReactNode;
  panelClassName: string;
}) {
  const expanded = open === id;

  return (
    <div
      className="relative hidden lg:block"
      data-header-preview={id}
      onPointerEnter={() => onOpenChange(id)}
      onPointerLeave={() => onOpenChange(null)}
      onFocusCapture={() => onOpenChange(id)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) onOpenChange(null);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          onOpenChange(null);
          event.currentTarget.querySelector<HTMLElement>("[data-preview-trigger]")?.focus();
        }
      }}
    >
      {trigger}
      {expanded && (
        <div className="absolute right-0 top-full pt-2">
          <section
            id={`${id}-preview-panel`}
            aria-label={label}
            className={`overflow-hidden rounded-lg border border-black/10 bg-white text-brand-black shadow-[0_12px_35px_rgba(0,0,0,0.18)] ${panelClassName}`}
          >
            {children}
          </section>
        </div>
      )}
    </div>
  );
}

function MegaMenuLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="group block py-1.5 text-[13px] font-medium text-white/65 transition-colors hover:text-white"
    >
      <span className="relative inline-block">
        {label}
        <span className="absolute -bottom-0.5 left-0 h-px w-0 bg-brand-gold transition-all duration-200 group-hover:w-full" />
      </span>
    </Link>
  );
}

function NavigationBranch({
  category,
  active,
  onActivate,
}: {
  category: StorefrontNavigationItem;
  active: boolean;
  onActivate: (id: string) => void;
}) {
  const hasChildren = category.children.length > 0;
  const mid = Math.max(1, Math.ceil(category.children.length / 2));
  const leftColumn = category.children.slice(0, mid);
  const rightColumn = category.children.slice(mid);
  const promoImage = category.image || category.children.find((child) => child.image)?.image || null;

  return (
    <div className="relative min-w-0" data-nav-branch>
      <Link
        href={category.href}
        title={category.name}
        onMouseEnter={() => onActivate(category.id)}
        onFocus={() => onActivate(category.id)}
        className={`flex min-w-0 items-center gap-0.5 px-2.5 py-5 text-[11px] font-bold uppercase tracking-[0.1em] transition-colors border-b-2 pb-1 xl:px-3 xl:tracking-[0.12em] ${
          category.highlighted || active
            ? "text-white border-brand-gold"
            : "text-white/80 border-transparent hover:text-white hover:border-white/40"
        }`}
        aria-expanded={hasChildren ? active : undefined}
        aria-haspopup={hasChildren ? "menu" : undefined}
      >
        <span className="max-w-20 truncate">{category.name}</span>
        {hasChildren && (
          <ChevronDown
            size={11}
            className={`flex-shrink-0 opacity-60 transition-transform duration-200 ${active ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        )}
      </Link>

      {hasChildren && (
        <div
          data-nav-dropdown
          onMouseEnter={() => onActivate(category.id)}
          className={`absolute left-0 top-full z-50 w-[760px] max-w-[92vw] origin-top-left border border-white/10 bg-brand-black text-left shadow-[0_28px_60px_-16px_rgba(0,0,0,0.85)] transition-all duration-200 ease-out ${
            active
              ? "pointer-events-auto visible translate-y-0 scale-100 opacity-100"
              : "pointer-events-none invisible -translate-y-2 scale-[0.98] opacity-0"
          }`}
        >
          <div className="flex">
            {/* Left: multi-column navigation links */}
            <div className="flex-1 p-7">
              <div className="mb-5 flex items-baseline justify-between gap-4 border-b border-white/10 pb-3">
                <Link
                  href={category.href}
                  className="text-base font-black uppercase tracking-wide text-white transition-colors hover:text-brand-gold"
                >
                  Shop {category.name}
                </Link>
                <Link
                  href={category.href}
                  className="shrink-0 text-[10px] font-bold uppercase tracking-[0.18em] text-brand-gold transition-colors hover:text-white"
                >
                  Shop all →
                </Link>
              </div>

              <div className="flex gap-x-10">
                <div className="flex-1">
                  {leftColumn.map((child) => (
                    <MegaMenuLink key={child.id} href={child.href} label={child.name} />
                  ))}
                </div>
                {rightColumn.length > 0 && (
                  <div className="flex-1">
                    {rightColumn.map((child) => (
                      <MegaMenuLink key={child.id} href={child.href} label={child.name} />
                    ))}
                  </div>
                )}
              </div>

              {/* Promotional callout strip */}
              <div className="mt-6 flex items-center justify-between gap-4 rounded-sm border border-brand-gold/25 bg-gradient-to-r from-brand-gold/10 to-transparent px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand-gold">Just dropped</p>
                  <p className="truncate text-sm font-semibold text-white">New {category.name} styles every week</p>
                </div>
                <Link
                  href={`${category.href}?sort=newest`}
                  className="shrink-0 rounded-sm bg-brand-gold px-4 py-2 text-[10px] font-black uppercase tracking-[0.14em] text-brand-black transition-colors hover:bg-white"
                >
                  Shop now
                </Link>
              </div>
            </div>

            {/* Right: promotional image */}
            <div className="relative hidden w-[260px] shrink-0 md:block">
              {promoImage ? (
                <Image
                  src={promoImage}
                  alt={`Shop ${category.name}`}
                  fill
                  sizes="260px"
                  className="object-cover"
                  unoptimized={promoImage.startsWith("http")}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-gold/25 via-brand-black to-brand-black">
                  <span className="text-4xl font-black uppercase tracking-[0.2em] text-white/20">
                    {category.name.slice(0, 2)}
                  </span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-brand-black/85 via-brand-black/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand-gold">Featured</p>
                <p className="mt-1 text-lg font-black uppercase leading-tight text-white">{category.name}</p>
                <Link
                  href={category.href}
                  className="mt-2 inline-block border-b border-white/60 pb-0.5 text-[11px] font-bold uppercase tracking-wider text-white transition-colors hover:border-brand-gold hover:text-brand-gold"
                >
                  Explore {category.name}
                </Link>
              </div>
            </div>
          </div>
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
      <div className="nav-dropdown absolute right-0 top-full z-50 max-h-[calc(100vh-5rem)] min-w-56 overflow-y-auto overscroll-contain border border-white/10 bg-brand-black py-2 shadow-[0_24px_48px_-16px_rgba(0,0,0,0.85)]">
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
  const [activeId, setActiveId] = useState<string | null>(null);
  const activeRef = useRef<string | null>(null);
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pathname = usePathname();

  const applyActive = useCallback((id: string | null) => {
    activeRef.current = id;
    setActiveId(id);
  }, []);

  const clearTimers = useCallback(() => {
    if (openTimer.current) { clearTimeout(openTimer.current); openTimer.current = null; }
    if (closeTimer.current) { clearTimeout(closeTimer.current); closeTimer.current = null; }
  }, []);

  // Hover intent: a short delay before the FIRST open (so a brush-past doesn't
  // trigger it), but instant switching once a panel is already open — that's
  // what makes moving across categories feel seamless with no flicker.
  const activate = useCallback((id: string) => {
    if (closeTimer.current) { clearTimeout(closeTimer.current); closeTimer.current = null; }
    if (openTimer.current) clearTimeout(openTimer.current);
    if (activeRef.current) {
      applyActive(id);
    } else {
      openTimer.current = setTimeout(() => {
        applyActive(id);
        openTimer.current = null;
      }, 70);
    }
  }, [applyActive]);

  const deactivate = useCallback(() => {
    if (openTimer.current) { clearTimeout(openTimer.current); openTimer.current = null; }
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => {
      applyActive(null);
      closeTimer.current = null;
    }, 160);
  }, [applyActive]);

  // Close when the cursor leaves the entire navigation area. Open panels are
  // DOM descendants of the nav, so moving into one does not fire mouseleave.
  const handleNavMouseLeave = useCallback((event: ReactMouseEvent<HTMLElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    deactivate();
  }, [deactivate]);

  // Clean up timers on unmount.
  useEffect(() => clearTimers, [clearTimers]);

  // Close the panel after navigating (clicking any link inside it).
  useEffect(() => {
    applyActive(null);
  }, [pathname, applyActive]);

  // Keyboard: Escape closes the open panel.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && activeRef.current) applyActive(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [applyActive]);

  const finalHighlighted = categories.length > directLimit && categories.at(-1)?.highlighted
    ? categories.at(-1) ?? null
    : null;
  const directEnd = Math.max(0, directLimit - (finalHighlighted ? 1 : 0));
  const direct = categories.slice(0, directEnd);
  const overflow = categories.slice(directEnd, finalHighlighted ? -1 : undefined);

  return (
    <nav
      className={`${primaryNavigationClass} ${className}`}
      aria-label="Primary navigation"
      onMouseLeave={handleNavMouseLeave}
    >
      {direct.map((category) => (
        <NavigationBranch
          key={category.id}
          category={category}
          active={activeId === category.id}
          onActivate={activate}
        />
      ))}
      <NavigationOverflow categories={overflow} />
      {finalHighlighted && (
        <NavigationBranch
          category={finalHighlighted}
          active={activeId === finalHighlighted.id}
          onActivate={activate}
        />
      )}
    </nav>
  );
}

export default function Header({ categories }: { categories: StorefrontNavigationItem[] }) {
  const [mobileOpen, setMobileOpen]   = useState(false);
  const [expandedCategoryId, setExpandedCategoryId] = useState<string | null>(null);
  const [scrolled, setScrolled]       = useState(false);
  const [searchOpen, setSearchOpen]   = useState(false);
  const [activePreview, setActivePreview] = useState<HeaderPreview | null>(null);
  const [customer, setCustomer] = useState<HeaderCustomer | null | undefined>(undefined);
  const { items, totalItems, hydrated } = useCart();
  const { count: wishlistCount }      = useWishlist();
  const headerRef = useRef<HTMLElement>(null);
  const settings = usePublicSettings();
  const logo = settings.logo_dark_url || settings.logo_url || "/brand/lampsi-logo.png";
  const logoScale = headerLogoScale(settings.header_logo_scale);

  // Float effect: glass + gold underline when scrolled, always visible
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/me", { cache: "no-store", signal: controller.signal })
      .then((response) => response.ok ? response.json() : { user: null })
      .then(({ user }) => setCustomer(user ?? null))
      .catch((error) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setCustomer(null);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!activePreview) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || !target.closest(`[data-header-preview="${activePreview}"]`)) {
        setActivePreview(null);
      }
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [activePreview]);

  async function signOutCustomer() {
    await fetch("/api/auth/logout", { method: "POST" });
    setCustomer(null);
    setActivePreview(null);
    window.location.replace("/");
  }

  function closeMobileMenu() {
    setMobileOpen(false);
    setExpandedCategoryId(null);
  }
  const bagState = cartPreviewState(hydrated, items);
  const bagSubtotal = items.reduce(
    (sum, item) => sum + Number(item.unitPrice ?? 0) * item.quantity,
    0
  );
  const customerName = customerFirstName(customer ?? null);

  const cartBadge = totalItems > 0 && (
    <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand-pink text-[10px] font-bold text-white">
      {totalItems > 9 ? "9+" : totalItems}
    </span>
  );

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
        className={`fixed top-0 left-0 right-0 z-50 w-full text-white transition-[background-color,box-shadow] duration-300 ${
          scrolled ? "bg-brand-black/95 shadow-[0_2px_24px_rgba(0,0,0,0.8)]" : "bg-brand-black"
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
            <Image
              src={logo}
              alt={settings.site_name}
              width={210}
              height={70}
              className="h-10 w-auto origin-center object-contain"
              style={{ transform: `scale(${logoScale})` }}
              priority
              unoptimized={logo.startsWith("http")}
            />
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

            <Link href="/account" className="hidden p-2.5 transition-colors hover:text-brand-pink sm:block lg:hidden" aria-label="Account">
              <User size={20} aria-hidden="true" />
            </Link>

            <DesktopActionPreview
              id="account"
              label="Customer account"
              open={activePreview}
              onOpenChange={setActivePreview}
              panelClassName="w-[22rem]"
              trigger={(
                <Link
                  href="/account"
                  data-preview-trigger
                  className="block p-2.5 transition-colors hover:text-brand-pink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold"
                  aria-label="Account"
                  aria-expanded={activePreview === "account"}
                  aria-controls="account-preview-panel"
                >
                  <User size={20} aria-hidden="true" />
                </Link>
              )}
            >
              <div className="border-b border-gray-100 p-5">
                {customer === undefined ? (
                  <p className="text-sm text-gray-500" role="status">Checking your account…</p>
                ) : customer ? (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gray-500">Welcome back</p>
                    <p className="mt-1 text-lg font-black">{customerName || "Customer"}</p>
                    <p className="mt-0.5 truncate text-xs text-gray-500">{customer.email}</p>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm font-black uppercase tracking-tight">Log In / Sign Up</p>
                    <p className="mt-1 text-xs leading-relaxed text-gray-500">Sign in to track orders and manage your account.</p>
                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <Link href="/auth/login" className="flex min-h-11 items-center justify-center rounded-full bg-brand-black px-4 text-xs font-bold text-white transition-colors hover:bg-brand-pink">Sign In</Link>
                      <Link href="/auth/register" className="flex min-h-11 items-center justify-center rounded-full border border-gray-300 px-4 text-xs font-bold transition-colors hover:border-brand-black">Create Account</Link>
                    </div>
                    <p className="mt-3 text-[10px] leading-relaxed text-gray-500">
                      By continuing, you agree to our <Link href="/privacy-policy" className="font-semibold underline">Privacy Policy</Link> and <Link href="/terms" className="font-semibold underline">Terms of Service</Link>.
                    </p>
                  </div>
                )}
              </div>
              <nav aria-label="Account shortcuts" className="p-2">
                {[
                  { href: "/account", label: "Account", icon: User },
                  { href: "/account/orders", label: "My Orders", icon: Package },
                  { href: "/account/profile", label: "My Info", icon: Pencil },
                  { href: "/account/addresses", label: "Addresses", icon: MapPin },
                  { href: "/wishlist", label: "Wishlist", icon: Heart },
                ].map(({ href, label, icon: Icon }) => (
                  <Link key={href} href={href} className="flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black">
                    <Icon size={17} className="text-gray-500" aria-hidden="true" />
                    {label}
                  </Link>
                ))}
                {customer && (
                  <button type="button" onClick={signOutCustomer} className="flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm font-medium text-brand-red transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red">
                    <LogOut size={17} aria-hidden="true" /> Sign Out
                  </button>
                )}
              </nav>
            </DesktopActionPreview>

            <Link href="/cart" className="relative p-2.5 transition-colors hover:text-brand-pink lg:hidden" aria-label="Cart">
              <ShoppingBag size={20} aria-hidden="true" />
              {cartBadge}
            </Link>

            <DesktopActionPreview
              id="cart"
              label="Bag preview"
              open={activePreview}
              onOpenChange={setActivePreview}
              panelClassName="w-[24rem]"
              trigger={(
                <Link
                  href="/cart"
                  data-preview-trigger
                  className="relative block p-2.5 transition-colors hover:text-brand-pink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold"
                  aria-label="Cart"
                  aria-expanded={activePreview === "cart"}
                  aria-controls="cart-preview-panel"
                >
                  <ShoppingBag size={20} aria-hidden="true" />
                  {cartBadge}
                </Link>
              )}
            >
              {bagState === "loading" ? (
                <p className="p-5 text-sm text-gray-500" role="status">Loading your bag…</p>
              ) : bagState === "empty" ? (
                <div className="p-5">
                  <p className="text-base font-black">Your bag is empty.</p>
                  <p className="mt-2 text-xs text-gray-600">Have an account? Sign in to view your bag</p>
                  <div className="mt-5 grid grid-cols-2 gap-2">
                    <Link href="/shop" className="flex min-h-11 items-center justify-center rounded-full bg-brand-black px-4 text-xs font-bold text-white transition-colors hover:bg-brand-pink">Start Shopping</Link>
                    <Link href="/auth/login" className="flex min-h-11 items-center justify-center rounded-full border border-gray-300 px-4 text-xs font-bold transition-colors hover:border-brand-black">Sign In</Link>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
                    <p className="text-sm font-black uppercase tracking-tight">Your Bag</p>
                    <span className="text-xs text-gray-500">{totalItems} {totalItems === 1 ? "item" : "items"}</span>
                  </div>
                  <ul className="max-h-64 divide-y divide-gray-100 overflow-y-auto px-5">
                    {items.slice(0, 4).map((item) => (
                      <li key={`${item.productId}:${item.variantId ?? "default"}`} className="py-3">
                        <p className="truncate text-sm font-semibold">{item.name}</p>
                        <p className="mt-0.5 text-xs text-gray-500">Qty {item.quantity}{item.size ? ` · ${item.size}` : ""}{item.color ? ` · ${item.color}` : ""}</p>
                      </li>
                    ))}
                  </ul>
                  <div className="border-t border-gray-100 p-5">
                    <div className="mb-4 flex items-center justify-between text-sm"><span className="text-gray-600">Subtotal</span><strong>{formatPrice(bagSubtotal)}</strong></div>
                    <Link href="/cart" className="flex min-h-11 items-center justify-center rounded-full bg-brand-black px-5 text-xs font-bold text-white transition-colors hover:bg-brand-pink">View Bag</Link>
                  </div>
                </div>
              )}
            </DesktopActionPreview>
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
              <Image src={logo} alt={settings.site_name} width={180} height={60} className="h-10 w-auto object-contain" unoptimized={logo.startsWith("http")} />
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
