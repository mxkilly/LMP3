"use client";

import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Heart,
  ShoppingBag,
  MessageCircle,
  ChevronRight,
  Star,
  Truck,
  RotateCcw,
  Shield,
  Minus,
  Plus,
  Bell,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { formatPrice, getDiscountPercent } from "@/lib/utils";
import ProductGrid from "@/components/products/ProductGrid";
import ProductGallery from "@/components/products/ProductGallery";
import ProductShare from "@/components/products/ProductShare";
import SizeGuideModal from "@/components/ui/SizeGuideModal";
import type { Product } from "@/types";
import { Skeleton } from "@/components/ui/Skeleton";
import { usePublicSettings } from "@/hooks/usePublicSettings";
import { normalizeWhatsAppNumber } from "@/lib/publicSettings";
import { findExactVariant, uniqueVariantValues } from "@/lib/productVariants";

const RECENTLY_VIEWED_KEY = "lampsi_recently_viewed";

function trackRecentlyViewed(productId: string) {
  try {
    const stored = JSON.parse(localStorage.getItem(RECENTLY_VIEWED_KEY) || "[]") as string[];
    const updated = [productId, ...stored.filter((id) => id !== productId)].slice(0, 10);
    localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(updated));
  } catch {}
}

function trackProductVisit(productId: string) {
  try {
    const key = `lampsi_product_visit_${productId}_${new Date().toISOString().slice(0, 10)}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    void fetch("/api/analytics/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId }),
      keepalive: true,
    });
  } catch {
    // Analytics must never affect shopping.
  }
}

interface ReviewForm {
  name: string;
  rating: number;
  body: string;
}

export default function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [quantity, setQuantity] = useState(1);
  const [addedToCart, setAddedToCart] = useState(false);
  const [activeTab, setActiveTab] = useState<"details" | "reviews">("details");
  const [reviewForm, setReviewForm] = useState<ReviewForm>({ name: "", rating: 5, body: "" });
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewMsg, setReviewMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [notifyEmail, setNotifyEmail] = useState("");
  const [notifySent, setNotifySent] = useState(false);
  const [notifyErr, setNotifyErr] = useState("");
  const [notifyLoading, setNotifyLoading] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const ctaRef = useRef<HTMLDivElement>(null);
  const [stickyVisible, setStickyVisible] = useState(false);

  const settings = usePublicSettings();
  const whatsappNumber = normalizeWhatsAppNumber(settings.contact_whatsapp || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER);
  const { addItem } = useCart();
  const { toggle, isWishlisted } = useWishlist();

  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    setProduct(null);
    fetch(`/api/products/${encodeURIComponent(slug)}`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error(response.status === 404 ? "Product not found." : "Unable to load this product.")))
      .then(({ product: p, related: rel }) => {
        setProduct(p);
        setRelated(rel || []);
        const firstAvailable = p?.variants.find((variant: Product["variants"][number]) => variant.stock > 0) ?? p?.variants[0];
        setSelectedSize(firstAvailable?.size ?? "");
        setSelectedColor(firstAvailable?.color ?? "");

        if (p?.id) {
          trackRecentlyViewed(p.id);
          trackProductVisit(p.id);
          // Load recently viewed products (excluding current)
          try {
            const ids = (JSON.parse(localStorage.getItem(RECENTLY_VIEWED_KEY) || "[]") as string[])
              .filter((id) => id !== p.id)
              .slice(0, 6);
            if (ids.length > 0) {
              fetch(`/api/products?ids=${encodeURIComponent(ids.join(","))}&limit=6`, { signal: controller.signal })
                .then((response) => response.ok ? response.json() : Promise.reject(new Error("Unable to load recently viewed products.")))
                .then(({ products }) => setRecentlyViewed(products || []))
                .catch(() => {});
            }
          } catch {}
        }
      })
      .catch((caught: unknown) => {
        if (!(caught instanceof DOMException && caught.name === "AbortError")) {
          setLoadError(caught instanceof Error ? caught.message : "Unable to load this product.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [loadAttempt, slug]);

  // Show sticky CTA when main CTA is scrolled out of view
  useEffect(() => {
    if (!ctaRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => setStickyVisible(!entry.isIntersecting),
      { threshold: 0 }
    );
    observer.observe(ctaRef.current);
    return () => observer.disconnect();
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const variant = findExactVariant(product.variants, { size: selectedSize, color: selectedColor });
    if (!variant || variant.stock <= 0) {
      setQuantity(1);
      return;
    }
    setQuantity((current) => Math.max(1, Math.min(current, Math.min(10, variant.stock))));
  }, [product, selectedColor, selectedSize]);

  async function handleNotifyMe(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    setNotifyLoading(true);
    setNotifyErr("");
    try {
      const res = await fetch("/api/stock-notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: notifyEmail,
          productId: product.id,
          variantId: selectedVariant?.id,
          size: selectedSize || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setNotifySent(true);
      } else {
        setNotifyErr(data.error || "Failed to subscribe");
      }
    } catch {
      setNotifyErr("Network error. Please try again.");
    } finally {
      setNotifyLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="container-store py-8 sm:py-12" aria-busy="true" aria-label="Loading product">
        <div className="grid gap-8 md:grid-cols-2 lg:gap-12">
          <div className="grid grid-cols-[64px_1fr] gap-3 sm:grid-cols-[80px_1fr]">
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="aspect-square w-full" />)}</div>
            <div className="shimmer relative aspect-[3/4] w-full overflow-hidden"><span className="absolute inset-0 flex items-center justify-center text-[11px] font-black uppercase tracking-[0.32em] text-neutral-400/60">LAMPSI</span></div>
          </div>
          <div className="space-y-5 pt-3">
            <Skeleton className="h-3 w-24" /><Skeleton className="h-10 w-4/5" /><Skeleton className="h-7 w-28" />
            <div className="space-y-2"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-2/3" /></div>
            <div className="border-y border-gray-100 py-5"><Skeleton className="mb-3 h-3 w-16" /><div className="flex gap-2">{[1, 2, 3, 4].map((item) => <Skeleton key={item} className="h-10 w-12" />)}</div></div>
            <Skeleton className="h-14 w-full" /><div className="grid grid-cols-3 gap-3">{[1, 2, 3].map((item) => <Skeleton key={item} className="h-16 w-full" />)}</div>
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="container-store py-20 text-center" role="alert">
        <p className="text-2xl font-bold">{loadError}</p>
        <p className="mt-2 text-sm text-gray-500">Check your connection and try again.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => setLoadAttempt((attempt) => attempt + 1)} className="btn-primary">Retry</button>
          <Link href="/shop" className="btn-outline">Back to Shop</Link>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="container-store py-20 text-center">
        <p className="text-2xl font-bold">Product not found</p>
        <Link href="/shop" className="btn-primary mt-6 inline-flex">
          Back to Shop
        </Link>
      </div>
    );
  }

  const wishlisted = isWishlisted(product.id);
  const sizes = uniqueVariantValues(product.variants, "size").map((option) => ({
    ...option,
    compatible: !selectedColor || (findExactVariant(product.variants, { size: option.value, color: selectedColor })?.stock ?? 0) > 0,
  }));
  const colors = uniqueVariantValues(product.variants, "color").map((option) => ({
    ...option,
    compatible: !selectedSize || (findExactVariant(product.variants, { size: selectedSize, color: option.value })?.stock ?? 0) > 0,
  }));
  const selectedVariant = findExactVariant(product.variants, { size: selectedSize, color: selectedColor });
  const currentPrice = Number(selectedVariant?.price ?? product.price);
  const totalStock = selectedVariant?.stock ?? 0;
  const isLowStock = totalStock > 0 && totalStock <= 3;
  const selectionIncomplete = (sizes.length > 0 && !selectedSize) || (colors.length > 0 && !selectedColor);
  const outOfStock = !selectionIncomplete && (!selectedVariant || totalStock === 0);
  const canAddToCart = Boolean(selectedVariant && selectedVariant.stock > 0 && !selectionIncomplete);
  const discountPercent = product.comparePrice
    ? getDiscountPercent(currentPrice, product.comparePrice)
    : 0;
  type CategoryNode = { name: string; slug: string; parent?: CategoryNode | null };
  const currentCategory = product.category as CategoryNode | undefined;
  const categoryPath: CategoryNode[] = [];
  let categoryCursor = currentCategory;
  while (categoryCursor && categoryPath.length < 4) {
    categoryPath.unshift(categoryCursor);
    categoryCursor = categoryCursor.parent ?? undefined;
  }

  function selectColor(color: string) {
    const compatible = !selectedSize || (findExactVariant(product!.variants, { size: selectedSize, color })?.stock ?? 0) > 0;
    setSelectedColor(color);
    if (!compatible) setSelectedSize("");
    setQuantity(1);
  }

  function selectSize(size: string) {
    const compatible = !selectedColor || (findExactVariant(product!.variants, { size, color: selectedColor })?.stock ?? 0) > 0;
    setSelectedSize(size);
    if (!compatible) setSelectedColor("");
    setQuantity(1);
  }

  const avgRating =
    (product as Product & { reviews?: { rating: number }[] }).reviews?.length
      ? (product as Product & { reviews: { rating: number }[] }).reviews.reduce(
          (s, r) => s + r.rating,
          0
        ) /
        (product as Product & { reviews: { rating: number }[] }).reviews.length
      : 0;

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    setReviewSubmitting(true);
    setReviewMsg(null);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...reviewForm, productId: product.id }),
      });
      const data = await res.json();
      if (res.ok) {
        setReviewMsg({ ok: true, text: data.message ?? "Review submitted! It will appear after moderation." });
        setReviewForm({ name: "", rating: 5, body: "" });
      } else {
        setReviewMsg({ ok: false, text: data.error ?? "Failed to submit review." });
      }
    } catch {
      setReviewMsg({ ok: false, text: "Network error. Please try again." });
    } finally {
      setReviewSubmitting(false);
    }
  }

  function handleAddToCart() {
    if (!selectedVariant || selectedVariant.stock <= 0) return;
    addItem(
      {
        productId: product!.id,
        variantId: selectedVariant.id,
        quantity,
        size: selectedSize || undefined,
        color: selectedColor || undefined,
        name: product!.name,
        slug: product!.slug,
        imageUrl: product!.images[0]?.url,
        unitPrice: currentPrice,
      },
      {
        productId: product!.id,
        variantId: selectedVariant.id,
        name: product!.name,
        slug: product!.slug,
        imageUrl: product!.images[0]?.url,
        unitPrice: currentPrice,
        size: selectedSize || undefined,
        color: selectedColor || undefined,
        quantity,
      }
    );
    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 2000);
  }

  return (
    <div className="container-store py-8">
      {/* Breadcrumb */}
      <nav className="mb-6 flex min-w-0 items-center gap-1.5 overflow-hidden text-xs text-gray-500" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-brand-black">
          Home
        </Link>
        <ChevronRight size={12} />
        <Link href="/shop" className="hover:text-brand-black">
          Shop
        </Link>
        <ChevronRight size={12} />
        {categoryPath.map((category) => (
          <span key={category.slug} className="contents">
            <Link
              href={`/category/${category.slug}`}
              className="max-w-28 truncate hover:text-brand-black sm:max-w-none"
            >
              {category.name}
            </Link>
            <ChevronRight size={12} />
          </span>
        ))}
        <span className="min-w-0 truncate font-medium text-gray-800" aria-current="page">{product.name}</span>
      </nav>

      {/* Main content */}
      <div className="grid md:grid-cols-2 gap-8 lg:gap-12">
        <ProductGallery images={product.images} productName={product.name} discountPercent={discountPercent} />

        {/* Details */}
        <div className="flex flex-col">
          {/* Name + rating */}
          <div className="mb-2">
            {(avgRating > 0) && (
              <div className="flex items-center gap-1 mb-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    size={14}
                    className={
                      i < Math.round(avgRating)
                        ? "text-brand-gold fill-brand-gold"
                        : "text-gray-300"
                    }
                  />
                ))}
                <span className="text-xs text-gray-500 ml-1">
                  ({(product as Product & { reviews?: unknown[] }).reviews?.length ?? 0})
                </span>
              </div>
            )}
            <div className="flex items-start justify-between gap-3">
              <h1 className="min-w-0 text-2xl font-black leading-snug text-brand-black sm:text-3xl">{product.name}</h1>
              <ProductShare slug={product.slug} title={product.name} />
            </div>
          </div>

          {/* Price */}
          <div className="flex items-center gap-3 mb-4">
            <span className="text-2xl font-bold text-brand-black">
              {formatPrice(currentPrice)}
            </span>
            {product.comparePrice && (
              <span className="text-lg text-gray-400 line-through">
                {formatPrice(product.comparePrice)}
              </span>
            )}
            {discountPercent > 0 && (
              <span className="badge-sale">Save {discountPercent}%</span>
            )}
          </div>

          {/* Exact-variant stock state */}
          <div className="mb-3 flex flex-wrap items-center gap-3" aria-live="polite">
            {isLowStock && (
              <span className="text-brand-red text-xs font-bold flex items-center gap-1">
                Only a few left
              </span>
            )}
            {outOfStock && (
              <span className="text-gray-500 text-sm font-semibold">
                Currently out of stock
              </span>
            )}
            {selectionIncomplete && (
              <span className="text-sm font-semibold text-gray-600">
                Choose {selectedSize ? "a color" : selectedColor ? "a size" : "your options"} to continue
              </span>
            )}
          </div>

          {/* Color selector */}
          {colors.length > 0 && (
            <div className="mb-4">
              <p className="text-xs font-bold uppercase tracking-widest mb-2">
                Color: <span className="font-normal normal-case">{selectedColor}</span>
              </p>
              <div className="flex gap-2 flex-wrap">
                {colors.map((color) => {
                  const sample = product.variants.find((variant) => variant.color === color.value);
                  return (
                    <button
                      key={color.value}
                      type="button"
                      onClick={() => selectColor(color.value)}
                      disabled={!color.available}
                      title={!color.available ? `${color.value} is out of stock` : !color.compatible ? `Select ${color.value} and choose another size` : color.value}
                      aria-label={`Color ${color.value}${!color.available ? ", out of stock" : !color.compatible ? ", requires another size" : ""}`}
                      aria-pressed={selectedColor === color.value}
                      className={`h-11 w-11 rounded-full border-2 p-1 transition-colors aria-pressed:border-brand-black disabled:cursor-not-allowed disabled:opacity-35 ${color.compatible ? "border-gray-300" : "border-dashed border-gray-300 opacity-55"}`}
                    >
                      <span className="block h-full w-full rounded-full border border-black/10" style={{ backgroundColor: sample?.colorHex || "#ccc" }} />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Size selector */}
          {sizes.length > 0 && (
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-bold uppercase tracking-widest">
                  Size: <span className="font-normal normal-case">{selectedSize}</span>
                </p>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="text-xs underline text-gray-500 hover:text-brand-black transition-colors cursor-pointer"
                >
                  Size Guide
                </button>
              </div>
              <div className="flex gap-2 flex-wrap">
                {sizes.map((size) => (
                  <button
                    key={size.value}
                    type="button"
                    onClick={() => selectSize(size.value)}
                    disabled={!size.available}
                    title={!size.available ? `${size.value} is out of stock` : !size.compatible ? `Select ${size.value} and choose another color` : size.value}
                    aria-label={`Size ${size.value}${!size.available ? ", out of stock" : !size.compatible ? ", requires another color" : ""}`}
                    aria-pressed={selectedSize === size.value}
                    className={`relative min-h-11 min-w-11 border px-3.5 py-2 text-xs font-semibold uppercase transition-colors disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400 disabled:line-through ${
                      selectedSize === size.value
                        ? "border-brand-black bg-brand-black text-white"
                        : size.compatible
                          ? "border-gray-300 hover:border-gray-600"
                          : "border-dashed border-gray-300 text-gray-400 line-through hover:border-gray-600"
                    }`}
                  >
                    {size.value}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity */}
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-widest mb-2">Qty</p>
            <div className="flex items-center gap-0 border border-gray-300 w-fit">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3 py-2.5 hover:bg-gray-100 transition-colors"
                aria-label="Decrease quantity"
              >
                <Minus size={14} />
              </button>
              <span className="px-4 text-sm font-semibold min-w-[2.5rem] text-center">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(10, selectedVariant?.stock ?? 1, q + 1))}
                disabled={!selectedVariant || quantity >= Math.min(10, selectedVariant.stock)}
                className="px-3 py-2.5 hover:bg-gray-100 transition-colors disabled:cursor-not-allowed disabled:opacity-35"
                aria-label="Increase quantity"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          {/* CTA buttons */}
          <div ref={ctaRef} className="flex gap-3 mb-4">
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!canAddToCart}
              className={`flex flex-1 items-center justify-center gap-2 py-4 text-sm font-bold uppercase tracking-widest transition-colors ${
                addedToCart
                  ? "bg-green-600 text-white"
                  : !canAddToCart
                  ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                  : "btn-primary"
              }`}
            >
              <ShoppingBag size={16} />
              {addedToCart ? "Added to Cart!" : selectionIncomplete ? "Select Options" : outOfStock ? "Out of Stock" : "Add to Cart"}
            </button>
            <button
              type="button"
              onClick={() => toggle(product.id)}
              className={`border-2 px-4 transition-colors ${
                wishlisted
                  ? "border-brand-red text-brand-red"
                  : "border-gray-300 text-gray-600 hover:border-brand-red hover:text-brand-red"
              }`}
              aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
              aria-pressed={wishlisted}
            >
              <Heart size={18} fill={wishlisted ? "currentColor" : "none"} />
            </button>
          </div>

          {/* Back in stock notification */}
          {outOfStock && (
            <div className="mb-4 border border-gray-200 p-4 bg-gray-50">
              {notifySent ? (
                <p className="text-green-600 text-sm font-semibold flex items-center gap-2">
                  <Bell size={15} /> We&apos;ll email you when it&apos;s back in stock!
                </p>
              ) : (
                <>
                  <p className="text-xs font-bold uppercase tracking-widest mb-2 flex items-center gap-1.5">
                    <Bell size={13} /> Notify me when available
                  </p>
                  <form onSubmit={handleNotifyMe} className="flex gap-2">
                    <input
                      type="email"
                      required
                      value={notifyEmail}
                      onChange={(e) => setNotifyEmail(e.target.value)}
                      placeholder="your@email.com"
                      className="input-field flex-1 text-sm py-2"
                    />
                    <button
                      type="submit"
                      disabled={notifyLoading}
                      className="btn-primary text-xs px-4 py-2 disabled:opacity-60"
                    >
                      {notifyLoading ? "…" : "Notify Me"}
                    </button>
                  </form>
                  {notifyErr && <p className="text-red-500 text-xs mt-1">{notifyErr}</p>}
                </>
              )}
            </div>
          )}

          {/* WhatsApp support is shown only when a real number is configured. */}
          {whatsappNumber && (
            <a
              href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(`Hi ${settings.site_name}, I'm interested in ${product.name} (${formatPrice(currentPrice)}).`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mb-6 flex items-center justify-center gap-2 border border-green-500 py-3 text-sm font-semibold text-green-600 transition-colors hover:bg-green-50"
            >
              <MessageCircle size={16} /> Ask about this item on WhatsApp
            </a>
          )}

          {/* Delivery info chips */}
          <div className="grid grid-cols-3 gap-3 mb-6 border-t pt-5">
            {[
              { icon: Truck, text: settings.delivery_standard_estimate },
              { icon: RotateCcw, text: `${settings.returns_window_days}-day returns` },
              { icon: Shield, text: "Secure checkout" },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex flex-col items-center gap-1 text-center">
                <Icon size={18} className="text-gray-500" />
                <span className="text-[10px] text-gray-500">{text}</span>
              </div>
            ))}
          </div>

          {/* Tabs: details / reviews */}
          <div className="border-t">
            <div className="flex">
              {(["details", "reviews"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`flex-1 py-3 text-xs font-bold uppercase tracking-widest border-b-2 transition-colors ${
                    activeTab === tab
                      ? "border-brand-black text-brand-black"
                      : "border-transparent text-gray-500"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <div className="py-4 text-sm text-gray-600 leading-relaxed">
              {activeTab === "details" ? (
                <div className="divide-y divide-gray-200 border-b border-gray-200">
                  <details className="group py-1" open>
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between font-bold text-gray-900 marker:content-none">Product Details <span className="text-lg font-normal transition-transform group-open:rotate-45">+</span></summary>
                    <div className="space-y-3 pb-4">
                      {product.description ? <p>{product.description}</p> : <p className="text-gray-400">No additional product description is available.</p>}
                      {product.tags && <div className="flex flex-wrap gap-1.5">{product.tags.split(",").map((tag) => <span key={tag} className="bg-gray-100 px-2 py-1 text-xs text-gray-600">{tag.trim()}</span>)}</div>}
                    </div>
                  </details>
                  {(product.fabric || product.careGuide) && (
                    <details className="group py-1">
                      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between font-bold text-gray-900 marker:content-none">Material &amp; Care <span className="text-lg font-normal transition-transform group-open:rotate-45">+</span></summary>
                      <div className="space-y-2 pb-4">
                        {product.fabric && <p><span className="font-semibold text-gray-800">Material:</span> {product.fabric}</p>}
                        {product.careGuide && <p><span className="font-semibold text-gray-800">Care:</span> {product.careGuide}</p>}
                      </div>
                    </details>
                  )}
                  <details className="group py-1">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between font-bold text-gray-900 marker:content-none">Shipping &amp; Returns <span className="text-lg font-normal transition-transform group-open:rotate-45">+</span></summary>
                    <div className="space-y-2 pb-4"><p>{settings.delivery_standard_estimate}</p><p>Returns are accepted within {settings.returns_window_days} days, subject to the returns policy.</p><Link href="/shipping" className="font-semibold underline underline-offset-4">Shipping information</Link>{" · "}<Link href="/returns" className="font-semibold underline underline-offset-4">Returns policy</Link></div>
                  </details>
                </div>
              ) : (
                <div>
                  {(product as Product & { reviews?: { id: string; name: string; rating: number; body: string; createdAt: string }[] }).reviews?.length ? (
                    <div className="space-y-4">
                      {(product as Product & { reviews: { id: string; name: string; rating: number; body: string; createdAt: string }[] }).reviews.map((r) => (
                        <div key={r.id} className="border-b pb-4">
                          <div className="flex items-center gap-2 mb-1">
                            <div className="flex">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star
                                  key={i}
                                  size={12}
                                  className={i < r.rating ? "text-brand-gold fill-brand-gold" : "text-gray-300"}
                                />
                              ))}
                            </div>
                            <span className="text-xs font-semibold">{r.name}</span>
                          </div>
                          <p className="text-xs text-gray-600">{r.body}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-400 italic">
                      No reviews yet. Be the first!
                    </p>
                  )}

                  {/* Submit review form */}
                  <form onSubmit={handleSubmitReview} className="mt-6 border-t pt-5 space-y-3">
                    <p className="font-bold text-xs uppercase tracking-widest">Write a Review</p>

                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setReviewForm((f) => ({ ...f, rating: n }))}
                          aria-label={`Rate ${n} star${n !== 1 ? "s" : ""}`}
                        >
                          <Star
                            size={20}
                            className={n <= reviewForm.rating ? "text-brand-gold fill-brand-gold" : "text-gray-300"}
                          />
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      required
                      placeholder="Your name"
                      className="input-field text-sm"
                      value={reviewForm.name}
                      onChange={(e) => setReviewForm((f) => ({ ...f, name: e.target.value }))}
                      maxLength={80}
                    />
                    <textarea
                      required
                      placeholder="Share your experience with this item..."
                      className="input-field text-sm resize-none"
                      rows={3}
                      value={reviewForm.body}
                      onChange={(e) => setReviewForm((f) => ({ ...f, body: e.target.value }))}
                      maxLength={1000}
                    />

                    {reviewMsg && (
                      <p className={`text-xs font-medium ${reviewMsg.ok ? "text-green-600" : "text-brand-red"}`}>
                        {reviewMsg.text}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={reviewSubmitting}
                      className="btn-primary text-xs px-6 py-2.5"
                    >
                      {reviewSubmitting ? "Submitting..." : "Submit Review"}
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Related products */}
      {related.length > 0 && (
        <div className="mt-16">
          <h2 className="section-heading mb-6">You May Also Like</h2>
          <ProductGrid products={related} />
        </div>
      )}

      {/* Recently viewed */}
      {recentlyViewed.length > 0 && (
        <div className="mt-16">
          <h2 className="section-heading mb-6">Recently Viewed</h2>
          <ProductGrid products={recentlyViewed} />
        </div>
      )}

      {/* Size Guide Modal */}
      <SizeGuideModal open={sizeGuideOpen} onClose={() => setSizeGuideOpen(false)} />

      {/* Sticky mobile add-to-cart bar */}
      {stickyVisible && canAddToCart && (
        <div className="fixed bottom-0 left-0 right-0 z-[100] md:hidden bg-white border-t border-gray-200 px-4 py-3 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold truncate">{product.name}</p>
              <p className="text-sm font-black text-brand-black">{formatPrice(currentPrice)}</p>
            </div>
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!canAddToCart}
              className={`flex items-center gap-2 px-6 py-3 text-sm font-bold uppercase tracking-wider flex-shrink-0 transition-colors ${
                addedToCart
                  ? "bg-green-600 text-white"
                  : "btn-primary"
              }`}
            >
              <ShoppingBag size={15} />
              {addedToCart ? "Added!" : "Add to Cart"}
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
