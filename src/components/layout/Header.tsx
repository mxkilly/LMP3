"use client";

import { cartLineKey } from "@/lib/cartLine";

import { useState, useEffect, useRef, useCallback } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { CloseOnNavigation, MenuLink as Link } from "./DepartmentContext";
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
  ArrowRight,
  ChevronRight,
  Package,
  Pencil,
  MapPin,
  LogOut,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import SearchOverlay from "@/components/layout/SearchOverlay";
import DepartmentEdit, { DepartmentFilters, EditPhotos, editLink } from "./DepartmentEdit";
import { usePublicSettings } from "@/hooks/usePublicSettings";
import { headerLogoScale } from "@/lib/publicSettings";
import { formatPrice } from "@/lib/utils";
import { cartPreviewState, customerFirstName } from "@/lib/storefrontPreview";
import type { StorefrontNavigationItem } from "@/lib/storefrontNavigation";

const primaryNavigationClass = "flex min-w-0 items-center gap-0";

/** Key identifying the shared "More" mega-menu in the active-menu state. */
const MORE_KEY = "__more__";
type ActivateMenu = (id: string, action?: "focus" | "toggle") => void;
/** Fixed mega-menu height (px). Clamped by max-height on short viewports. */
const MEGA_MENU_HEIGHT = 388;

/** Reactive media-query hook (client-only; safe for hover-driven content). */
function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia(query);
    setMatches(mql.matches);
    const onChange = (event: MediaQueryListEvent) => setMatches(event.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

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

function hasDropdown(category: StorefrontNavigationItem) {
  return category.children.length > 0 || Boolean(category.edit?.styles.length);
}

function MobileLabel({ category }: { category: StorefrontNavigationItem }) {
  const image = category.image || category.edit?.picks[0]?.image;
  return (
    <span className="flex min-w-0 items-center gap-4">
      {image && <Image src={image} width={48} height={56} alt="" className="h-14 w-12 shrink-0 bg-stone-100 object-cover object-top" />}
      {category.name}
    </span>
  );
}

/**
 * ONE shared, full-width mega-menu container. Mounted once and held absolutely
 * stationary (fixed left/top/width/height) while the active category changes —
 * only the inner content swaps. Anchored directly beneath the black header via
 * `top: 100%` of the full-width header wrapper, overlaying page content.
 */
function SharedMegaMenu({
  categories,
  activeMenu,
  open,
  overflowMenus,
  innerRef,
  onEnter,
  onLeave,
}: {
  categories: StorefrontNavigationItem[];
  activeMenu: string | null;
  open: boolean;
  overflowMenus: StorefrontNavigationItem[];
  innerRef: React.RefObject<HTMLDivElement | null>;
  onEnter: () => void;
  onLeave: (event: ReactMouseEvent<HTMLDivElement>) => void;
}) {
  const isMore = activeMenu === MORE_KEY;
  const menu = !isMore && activeMenu
    ? categories.find((category) => category.id === activeMenu) ?? null
    : null;
  const hasContent = isMore ? overflowMenus.length > 0 : Boolean(menu);

  return (
    <div
      ref={innerRef}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      aria-hidden={!open}
      id="department-menu"
      data-shared-mega-menu
      className={`absolute inset-x-0 top-full z-40 hidden bg-white text-left text-brand-black shadow-[0_24px_48px_-12px_rgba(0,0,0,0.3)] lg:block ${
        open ? "visible opacity-100" : "invisible opacity-0 pointer-events-none"
      }`}
      style={{ height: MEGA_MENU_HEIGHT, maxHeight: "calc(100vh - 4rem)" }}
    >
      <div className="container-store h-full">
        {open && hasContent && <DepartmentEdit key={activeMenu} category={menu} overflow={overflowMenus} />}
      </div>
    </div>
  );
}

function NavigationBranch({
  category,
  active,
  onActivate,
}: {
  category: StorefrontNavigationItem;
  active: boolean;
  onActivate: ActivateMenu;
}) {
  const hasChildren = hasDropdown(category);
  return (
    <div className={`flex min-w-0 items-center border-b-2 ${active ? "border-brand-gold text-white" : "border-transparent text-white/90 hover:text-white"}`}
      onPointerEnter={event => { if (event.pointerType === "mouse") onActivate(hasChildren ? category.id : ""); }} data-nav-branch>
      <Link
        href={category.href}
        title={category.name}
        className={`flex h-[62px] min-w-0 items-center pl-2.5 text-xs font-extrabold uppercase tracking-[.08em] xl:pl-4 ${hasChildren ? "" : "pr-3"} ${category.highlighted ? "text-[#ff85bd]" : ""}`}
      >
        <span className="max-w-20 truncate">{category.name}</span>
      </Link>
      {hasChildren && <button type="button" aria-expanded={active} aria-controls="department-menu"
        aria-label={`${category.name} submenu`} onClick={event => onActivate(category.id, event.detail ? "toggle" : "focus")}
        className="grid h-11 w-7 shrink-0 place-items-center hover:text-brand-gold [@media(pointer:coarse)]:w-11">
        <ChevronDown size={13} className={`transition-transform ${active ? "rotate-180" : ""}`} aria-hidden />
      </button>}
    </div>
  );
}

function NavigationOverflow({
  categories,
  active,
  onActivate,
}: {
  categories: StorefrontNavigationItem[];
  active: boolean;
  onActivate: ActivateMenu;
}) {
  if (categories.length === 0) return null;
  return (
    <div className="relative">
      <button
        type="button"
        onPointerEnter={event => { if (event.pointerType === "mouse") onActivate(MORE_KEY); }}
        onClick={event => onActivate(MORE_KEY, event.detail ? "toggle" : "focus")}
        className={`flex h-16 items-center gap-2 border-b-2 px-3 text-xs font-extrabold uppercase tracking-[.08em] transition-colors ${
          active
            ? "text-white border-brand-gold"
            : "text-white/80 border-transparent hover:text-white hover:border-white/40"
        }`}
        aria-controls="department-menu"
        aria-expanded={active}
      >
        More
        <ChevronDown size={11} className={`opacity-60 transition-transform duration-200 ${active ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
    </div>
  );
}

function DesktopNavigation({
  categories,
  directLimit,
  className,
  activeMenu,
  onActivate,
}: {
  categories: StorefrontNavigationItem[];
  directLimit: number;
  className: string;
  activeMenu: string | null;
  onActivate: ActivateMenu;
}) {
  const finalHighlighted = categories.length > directLimit && categories.at(-1)?.highlighted
    ? categories.at(-1) ?? null
    : null;
  const directEnd = Math.max(0, directLimit - (finalHighlighted ? 1 : 0));
  const direct = categories.slice(0, directEnd);
  const overflow = categories.slice(directEnd, finalHighlighted ? -1 : undefined);

  return (
    <nav className={`${primaryNavigationClass} ${className}`} aria-label="Primary navigation">
      {direct.map((category) => (
        <NavigationBranch
          key={category.id}
          category={category}
          active={activeMenu === category.id}
          onActivate={onActivate}
        />
      ))}
      <NavigationOverflow
        categories={overflow}
        active={activeMenu === MORE_KEY}
        onActivate={onActivate}
      />
      {finalHighlighted && (
        <NavigationBranch
          category={finalHighlighted}
          active={activeMenu === finalHighlighted.id}
          onActivate={onActivate}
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

  // ── Shared mega-menu state ──────────────────────────────────────────────
  // ONE stationary, full-width container drives every category. Hover intent
  // lives here (not per-trigger) so the panel never collapses/reopens while
  // moving between WOMEN → CURVE+ → MEN → KIDS → MORE.
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const activeMenuRef = useRef<string | null>(null);
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navAreaRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const pathname = usePathname();
  const isWideViewport = useMediaQuery("(min-width: 1280px)");

  const setMenu = useCallback((id: string | null) => {
    activeMenuRef.current = id;
    setActiveMenu(id);
  }, []);

  const clearMenuTimers = useCallback(() => {
    if (openTimer.current) { clearTimeout(openTimer.current); openTimer.current = null; }
    if (closeTimer.current) { clearTimeout(closeTimer.current); closeTimer.current = null; }
  }, []);

  // Brief delay on first open (so a brush-past doesn't trigger it); instant
  // switch once a panel is already open — that keeps the container stationary.
  const dismissMenu = useCallback(() => {
    clearMenuTimers();
    setMenu(null);
  }, [clearMenuTimers, setMenu]);

  const activateMenu = useCallback<ActivateMenu>((id, action) => {
    clearMenuTimers();
    setActivePreview(null);
    if (!id || (action === "toggle" && activeMenuRef.current === id)) {
      setMenu(null);
    } else if (activeMenuRef.current || action) {
      setMenu(id);
      if (action === "focus") requestAnimationFrame(() => panelRef.current?.querySelector("a")?.focus());
    } else {
      openTimer.current = setTimeout(() => { setMenu(id); openTimer.current = null; }, 70);
    }
  }, [clearMenuTimers, setMenu]);

  const cancelMenuClose = useCallback(() => {
    if (closeTimer.current) { clearTimeout(closeTimer.current); closeTimer.current = null; }
  }, []);

  const scheduleMenuClose = useCallback(() => {
    if (openTimer.current) { clearTimeout(openTimer.current); openTimer.current = null; }
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => { setMenu(null); closeTimer.current = null; }, 160);
  }, [setMenu]);

  // Close when the cursor leaves the nav area and isn't entering the panel.
  const handleNavAreaMouseLeave = useCallback((event: ReactMouseEvent<HTMLDivElement>) => {
    const related = event.relatedTarget instanceof Node ? event.relatedTarget : null;
    if (related && (navAreaRef.current?.contains(related) || panelRef.current?.contains(related))) return;
    scheduleMenuClose();
  }, [scheduleMenuClose]);

  // Close when the cursor leaves the panel and isn't returning to the nav.
  const handlePanelMouseLeave = useCallback((event: ReactMouseEvent<HTMLDivElement>) => {
    const related = event.relatedTarget instanceof Node ? event.relatedTarget : null;
    if (related && navAreaRef.current?.contains(related)) return;
    scheduleMenuClose();
  }, [scheduleMenuClose]);

  useEffect(() => clearMenuTimers, [clearMenuTimers]);

  // Close the panel after navigating (clicking any link inside it).
  useEffect(() => {
    dismissMenu();
  }, [pathname, isWideViewport, dismissMenu]);

  useEffect(() => {
    const desktop = matchMedia("(min-width: 1024px)");
    const reset = () => {
      dismissMenu();
      setMobileOpen(false);
      setExpandedCategoryId(null);
    };
    desktop.addEventListener("change", reset);
    return () => desktop.removeEventListener("change", reset);
  }, [dismissMenu]);

  // Keyboard: Escape closes the open panel.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (panelRef.current?.contains(document.activeElement)) {
        const buttons = navAreaRef.current?.querySelectorAll<HTMLButtonElement>('button[aria-expanded="true"]');
        Array.from(buttons ?? []).find(button => button.offsetWidth)?.focus();
      }
      dismissMenu();
    };
    const outside = (event: Event) => {
      if (!(event.target instanceof Node) || navAreaRef.current?.contains(event.target) || panelRef.current?.contains(event.target)) return;
      dismissMenu();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [dismissMenu]);

  // Overflow menus for the shared panel, matching the visible breakpoint's
  // direct limit (7 at xl/≥1280px, otherwise 5) so "More" stays in sync.
  const panelLimit = isWideViewport ? 7 : 5;
  const panelFinalHighlighted = categories.length > panelLimit && categories.at(-1)?.highlighted
    ? categories.at(-1) ?? null
    : null;
  const panelDirectEnd = Math.max(0, panelLimit - (panelFinalHighlighted ? 1 : 0));
  const overflowMenus = categories.slice(panelDirectEnd, panelFinalHighlighted ? -1 : undefined);
  const megaMenuOpen = activeMenu !== null;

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
  const cartLabel = totalItems > 0
    ? `Cart ${totalItems > 9 ? "9+" : totalItems} ${totalItems === 1 ? "item" : "items"}`
    : "Cart";

  return (
    <Dialog.Root
      open={mobileOpen}
      onOpenChange={(open) => {
        setMobileOpen(open);
        if (!open) setExpandedCategoryId(null);
      }}
    >
      <CloseOnNavigation close={dismissMenu}>
      <header
        ref={headerRef}
        className={`fixed top-0 left-0 right-0 z-50 w-full text-white transition-[background-color,box-shadow] duration-300 ${
          scrolled ? "bg-brand-black/95 shadow-[0_2px_24px_rgba(0,0,0,0.8)]" : "bg-brand-black"
        }`}
      >
        <div className="container-store">
          <div className="flex h-16 items-center justify-between gap-2 sm:gap-4">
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
              className="h-11 w-auto origin-center object-contain"
              style={{ transform: `scale(${logoScale})` }}
              priority
              unoptimized={logo.startsWith("http")}
            />
          </Link>

          {/* Desktop navigation uses deterministic overflow limits, avoiding layout reads. */}
          <div ref={navAreaRef} onMouseLeave={handleNavAreaMouseLeave} className="flex min-w-0 items-center">
            <DesktopNavigation
              categories={categories}
              directLimit={5}
              className="hidden lg:flex xl:hidden"
              activeMenu={activeMenu}
              onActivate={activateMenu}
            />
            <DesktopNavigation
              categories={categories}
              directLimit={7}
              className="hidden xl:flex"
              activeMenu={activeMenu}
              onActivate={activateMenu}
            />
          </div>

          {/* Right actions */}
          <div className="flex shrink-0 items-center gap-0.5" onPointerEnter={dismissMenu}>
            <button
              onClick={() => setSearchOpen(true)}
              className="p-2.5 hover:text-brand-pink transition-colors cursor-pointer"
              aria-label="Search"
            >
              <Search size={20} />
            </button>

            <Link href="/wishlist" className="relative hidden p-2.5 hover:text-brand-pink transition-colors sm:block" aria-label={wishlistCount > 0 ? `Wishlist ${wishlistCount} saved` : "Wishlist"}>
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
                      <Link href="/auth/login" className="btn-sweep btn-sweep-right btn-sweep-pink flex min-h-11 items-center justify-center rounded-full bg-brand-black px-4 text-xs font-bold text-white">Sign In</Link>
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

            <Link href="/cart" className="relative p-2.5 transition-colors hover:text-brand-pink lg:hidden" aria-label={cartLabel}>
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
                   aria-label={cartLabel}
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
                    <Link href="/shop" className="btn-sweep btn-sweep-right btn-sweep-pink flex min-h-11 items-center justify-center rounded-full bg-brand-black px-4 text-xs font-bold text-white">Start Shopping</Link>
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
                      <li key={cartLineKey(item)} className="flex items-center gap-3 py-3">
                        {item.imageUrl && <Image src={item.imageUrl} width={48} height={60} alt="" className="h-[60px] w-12 shrink-0 object-cover object-top" />}
                        <div className="min-w-0 flex-1">
                          <Link href={item.slug ? `/product/${item.slug}` : "/cart"} className="line-clamp-2 text-sm font-semibold hover:underline">{item.name || "View item"}</Link>
                          <p className="mt-0.5 text-xs text-gray-600">Qty {item.quantity}{item.size ? ` · ${item.size}` : ""}{item.color ? ` · ${item.color}` : ""}</p>
                        </div>
                        {item.unitPrice != null && <strong className="text-xs">{formatPrice(item.unitPrice * item.quantity)}</strong>}
                      </li>
                    ))}
                  </ul>
                  <div className="border-t border-gray-100 p-5">
                    <div className="mb-4 flex items-center justify-between text-sm"><span className="text-gray-600">Subtotal</span><strong>{formatPrice(bagSubtotal)}</strong></div>
                    <Link href="/cart" className="btn-sweep btn-sweep-right btn-sweep-pink flex min-h-11 items-center justify-center rounded-full bg-brand-black px-5 text-xs font-bold text-white">View Bag</Link>
                  </div>
                </div>
              )}
            </DesktopActionPreview>
          </div>
        </div>
      </div>

      {/* Shared full-width mega menu — ONE stationary container for every
          category, anchored beneath the black header and overlaying content. */}
      <SharedMegaMenu
        categories={categories}
        activeMenu={activeMenu}
        open={megaMenuOpen}
        overflowMenus={overflowMenus}
        innerRef={panelRef}
        onEnter={cancelMenuClose}
        onLeave={handlePanelMouseLeave}
      />

      {/* Search overlay */}
      <SearchOverlay open={searchOpen} categories={categories} onClose={() => setSearchOpen(false)} />

      {/* Gold accent line when scrolled */}
      {scrolled && (
        <div className="h-px bg-gradient-to-r from-transparent via-brand-gold/40 to-transparent" />
      )}

      {/* Mobile drawer */}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[150] bg-black/55 lg:hidden" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-[151] h-dvh w-[min(92vw,34rem)] overflow-y-auto overscroll-contain bg-white pb-[env(safe-area-inset-bottom)] text-brand-black motion-safe:animate-slide-in lg:hidden">
            <Dialog.Title className="sr-only">Store navigation</Dialog.Title>
            <div className="sticky top-0 z-10 flex h-16 items-center justify-between bg-brand-black px-4">
              <Image src={logo} alt={settings.site_name} width={180} height={60} className="h-11 w-auto object-contain" unoptimized={logo.startsWith("http")} />
              <button type="button" className="ml-auto grid size-11 place-items-center text-white" aria-label="Search store"
                onClick={() => { closeMobileMenu(); setSearchOpen(true); }}><Search size={21} /></button>
              <Dialog.Close asChild>
                <button className="grid size-11 place-items-center text-white transition-colors hover:text-brand-pink" aria-label="Close menu">
                  <X size={24} />
                </button>
              </Dialog.Close>
            </div>
            <CloseOnNavigation close={closeMobileMenu}>
            <nav aria-label="Shop departments">
              <div className="flex items-center justify-around bg-[#431127] text-[11px] font-bold uppercase tracking-widest text-white">
                <Link className="py-4" href="/shop">Shop all</Link>
                <Link className="py-4" href="/shop?sort=newest">New in</Link>
                <Link className="py-4" href="/shop?sort=trending">Trending</Link>
              </div>
              {categories.map((cat) => hasDropdown(cat) ? (
                <div key={cat.id} className="border-b border-stone-200">
                  <button
                    type="button"
                    onClick={event => {
                      const button = event.currentTarget;
                      if (expandedCategoryId !== cat.id) requestAnimationFrame(() => button.scrollIntoView({ block: "start" }));
                      setExpandedCategoryId(current => current === cat.id ? null : cat.id);
                    }}
                    className={`flex min-h-14 w-full scroll-mt-16 items-center justify-between gap-3 px-5 py-2 text-left text-sm font-extrabold uppercase tracking-[.1em] aria-expanded:bg-[#fff3f7] aria-expanded:text-[#831744] ${cat.highlighted ? "text-[#a11054]" : ""}`}
                    aria-expanded={expandedCategoryId === cat.id}
                    aria-controls={`mobile-category-${cat.id}`}
                  >
                    <MobileLabel category={cat} />
                    <ChevronDown size={15} className={`transition-transform ${expandedCategoryId === cat.id ? "rotate-180" : ""}`} />
                  </button>
                  {expandedCategoryId === cat.id && (
                    <div id={`mobile-category-${cat.id}`} className="px-5 pb-6">
                      <Link href={cat.href} className="mb-3 flex min-h-12 items-center justify-between border-b border-stone-200 text-xs font-extrabold uppercase tracking-wider text-[#831744]">
                        Shop All {cat.name} <ArrowRight size={18} aria-hidden />
                      </Link>
                      <div className="mb-4 grid grid-cols-2 gap-3">
                        <div>
                          {cat.children.map(child => <Link key={child.id} href={child.href} className={editLink}>{child.name}</Link>)}
                          {cat.edit?.styles.map(style => <Link key={style.href} href={style.href} className={editLink}>{style.name}</Link>)}
                        </div>
                        <div className="pt-3"><DepartmentFilters category={cat} /></div>
                      </div>
                      <EditPhotos departments={[cat]} />
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  key={cat.id}
                  href={cat.href}
                  className={`flex min-h-14 items-center justify-between gap-3 border-b border-stone-200 px-5 py-2 text-sm font-extrabold uppercase tracking-[.1em] ${
                    cat.highlighted ? "text-[#a11054]" : ""
                  }`}
                >
                  <MobileLabel category={cat} /><ChevronRight size={16} aria-hidden />
                </Link>
              ))}
              <div className="grid grid-cols-2 gap-x-4 bg-stone-50 px-5 py-4">
                <Link href="/account" className={editLink}>My Account</Link>
                <Link href="/wishlist" className={editLink}>
                  Wishlist {wishlistCount > 0 && ` (${wishlistCount})`}
                </Link>
                <Link href="/track/search" className={editLink}>Track Order</Link>
                <Link href="/contact" className={editLink}>Human Support</Link>
              </div>
            </nav>
            </CloseOnNavigation>
        </Dialog.Content>
      </Dialog.Portal>
      </header>
      </CloseOnNavigation>
    </Dialog.Root>
  );
}
