"use client";

import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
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
  ZoomIn,
  X,
  Users,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { formatPrice, getDiscountPercent } from "@/lib/utils";
import ProductGrid from "@/components/products/ProductGrid";
import SizeGuideModal from "@/components/ui/SizeGuideModal";
import type { Product } from "@/types";
import { Skeleton } from "@/components/ui/Skeleton";
import { usePublicSettings } from "@/hooks/usePublicSettings";
import { normalizeWhatsAppNumber } from "@/lib/publicSettings";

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
  const [selectedImage, setSelectedImage] = useState(0);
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
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const ctaRef = useRef<HTMLDivElement>(null);
  const [stickyVisible, setStickyVisible] = useState(false);

  const settings = usePublicSettings();
  const whatsappNumber = normalizeWhatsAppNumber(settings.contact_whatsapp || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER);
  const { addItem } = useCart();
  const { toggle, isWishlisted } = useWishlist();

  useEffect(() => {
    if (!slug) return;
    fetch(`/api/products/${slug}`)
      .then((r) => r.json())
      .then(({ product: p, related: rel }) => {
        setProduct(p);
        setRelated(rel || []);
        if (p?.variants[0]?.size) setSelectedSize(p.variants[0].size);
        if (p?.variants[0]?.color) setSelectedColor(p.variants[0].color);

        if (p?.id) {
          trackRecentlyViewed(p.id);
          trackProductVisit(p.id);
          // Load recently viewed products (excluding current)
          try {
            const ids = (JSON.parse(localStorage.getItem(RECENTLY_VIEWED_KEY) || "[]") as string[])
              .filter((id) => id !== p.id)
              .slice(0, 6);
            if (ids.length > 0) {
              fetch(`/api/products?ids=${ids.join(",")}&limit=6`)
                .then((r) => r.json())
                .then(({ products }) => setRecentlyViewed(products || []))
                .catch(() => {});
            }
          } catch {}
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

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

  // Random viewer count seeded by product id (consistent for a session)
  const viewerCount = product
    ? 3 + (product.id.charCodeAt(0) % 18)
    : 0;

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
            <Skeleton className="aspect-[3/4] w-full" />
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
  const sizes = [...new Set(product.variants.map((v) => v.size).filter(Boolean))];
  const colors = [
    ...new Map(
      product.variants
        .filter((v) => v.color)
        .map((v) => [v.color, v])
    ).values(),
  ];
  const selectedVariant = product.variants.find(
    (v) =>
      (!selectedSize || v.size === selectedSize) &&
      (!selectedColor || v.color === selectedColor)
  );

  const totalStock = selectedVariant?.stock ?? product.variants.reduce((s, v) => s + v.stock, 0);
  const isLowStock = totalStock > 0 && totalStock <= 5;
  const outOfStock = totalStock === 0;
  const discountPercent = product.comparePrice
    ? getDiscountPercent(product.price, product.comparePrice)
    : 0;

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
    addItem(
      {
        productId: product!.id,
        variantId: selectedVariant?.id,
        quantity,
        size: selectedSize || undefined,
        color: selectedColor || undefined,
      },
      { name: product!.name, size: selectedSize || undefined, quantity }
    );
    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 2000);
  }

  return (
    <div className="container-store py-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs text-gray-500 mb-6">
        <Link href="/" className="hover:text-brand-black">
          Home
        </Link>
        <ChevronRight size={12} />
        <Link href="/shop" className="hover:text-brand-black">
          Shop
        </Link>
        <ChevronRight size={12} />
        {product.category && (
          <>
            <Link
              href={`/category/${product.category.slug}`}
              className="hover:text-brand-black"
            >
              {product.category.name}
            </Link>
            <ChevronRight size={12} />
          </>
        )}
        <span className="text-gray-800 font-medium">{product.name}</span>
      </nav>

      {/* Main content */}
      <div className="grid md:grid-cols-2 gap-8 lg:gap-12">
        {/* Images */}
        <div className="space-y-3">
          <div
            className="relative aspect-[3/4] overflow-hidden bg-gray-100 cursor-zoom-in group"
            onClick={() => setLightboxOpen(true)}
          >
            {product.images[selectedImage] && (
              <Image
                src={product.images[selectedImage].url}
                alt={product.images[selectedImage].alt || product.name}
                fill
                className="object-cover transition-transform duration-500 group-hover:scale-105"
                priority
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            )}
            {discountPercent > 0 && (
              <span className="absolute top-3 left-3 badge-sale text-sm px-3 py-1">
                -{discountPercent}% OFF
              </span>
            )}
            <div className="absolute bottom-3 right-3 bg-black/60 text-white p-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
              <ZoomIn size={16} />
            </div>
          </div>

          {/* Lightbox */}
          {lightboxOpen && product.images[selectedImage] && (
            <div
              className="fixed inset-0 z-[400] flex items-center justify-center bg-black/90"
              onClick={() => setLightboxOpen(false)}
            >
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="absolute top-4 right-4 text-white bg-white/10 hover:bg-white/20 p-2 rounded-full transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X size={22} />
              </button>
              <div className="relative max-w-2xl w-full mx-4" style={{ maxHeight: "90vh" }}>
                <Image
                  src={product.images[selectedImage].url}
                  alt={product.images[selectedImage].alt || product.name}
                  width={800}
                  height={1067}
                  className="object-contain w-full h-auto max-h-[90vh]"
                  onClick={(e) => e.stopPropagation()}
                />
              </div>
              {product.images.length > 1 && (
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2">
                  {product.images.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setSelectedImage(i); }}
                      className={`h-2 rounded-full transition-all ${i === selectedImage ? "w-6 bg-white" : "w-2 bg-white/40"}`}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {product.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto scrollbar-hide">
              {product.images.map((img, i) => (
                <button
                  key={img.id}
                  onClick={() => setSelectedImage(i)}
                  className={`relative flex-shrink-0 w-20 h-24 overflow-hidden border-2 transition-colors ${
                    selectedImage === i
                      ? "border-brand-black"
                      : "border-transparent"
                  }`}
                >
                  <Image
                    src={img.url}
                    alt={img.alt || `View ${i + 1}`}
                    fill
                    className="object-cover"
                    sizes="80px"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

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
            <h1 className="text-2xl font-black text-brand-black leading-snug">
              {product.name}
            </h1>
          </div>

          {/* Price */}
          <div className="flex items-center gap-3 mb-4">
            <span className="text-2xl font-bold text-brand-black">
              {formatPrice(product.price)}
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

          {/* Live viewer count + stock warning */}
          <div className="flex items-center gap-3 mb-3 flex-wrap">
            {!outOfStock && (
              <span className="flex items-center gap-1.5 text-xs text-gray-500 bg-gray-50 border border-gray-200 px-2.5 py-1.5">
                <Users size={12} className="text-brand-pink" />
                <span><strong className="text-brand-black">{viewerCount}</strong> people viewing this</span>
              </span>
            )}
            {isLowStock && (
              <span className="text-brand-red text-xs font-bold flex items-center gap-1">
                Only {totalStock} left in stock!
              </span>
            )}
            {outOfStock && (
              <span className="text-gray-500 text-sm font-semibold">
                Currently out of stock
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
                {colors.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => setSelectedColor(v.color!)}
                    title={v.color!}
                    className={`h-8 w-8 rounded-full border-2 transition-all ${
                      selectedColor === v.color
                        ? "border-brand-black scale-110"
                        : "border-gray-300"
                    }`}
                    style={{ backgroundColor: v.colorHex || "#ccc" }}
                  />
                ))}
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
                {sizes.map((s) => (
                  <button
                    key={s}
                    onClick={() => setSelectedSize(s!)}
                    className={`border px-3.5 py-2 text-xs font-semibold uppercase transition-all ${
                      selectedSize === s
                        ? "border-brand-black bg-brand-black text-white"
                        : "border-gray-300 hover:border-gray-600"
                    }`}
                  >
                    {s}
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
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3 py-2.5 hover:bg-gray-100 transition-colors"
              >
                <Minus size={14} />
              </button>
              <span className="px-4 text-sm font-semibold min-w-[2.5rem] text-center">
                {quantity}
              </span>
              <button
                onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                className="px-3 py-2.5 hover:bg-gray-100 transition-colors"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          {/* CTA buttons */}
          <div ref={ctaRef} className="flex gap-3 mb-4">
            <button
              onClick={handleAddToCart}
              disabled={outOfStock}
              className={`flex-1 flex items-center justify-center gap-2 py-4 text-sm font-bold uppercase tracking-widest transition-all ${
                addedToCart
                  ? "bg-green-600 text-white"
                  : outOfStock
                  ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                  : "btn-primary"
              }`}
            >
              <ShoppingBag size={16} />
              {addedToCart ? "Added to Cart!" : outOfStock ? "Out of Stock" : "Add to Cart"}
            </button>
            <button
              onClick={() => toggle(product.id)}
              className={`border-2 px-4 transition-colors ${
                wishlisted
                  ? "border-brand-red text-brand-red"
                  : "border-gray-300 text-gray-600 hover:border-brand-red hover:text-brand-red"
              }`}
              aria-label="Add to wishlist"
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
              href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(`Hi ${settings.site_name}, I'm interested in ${product.name} (${formatPrice(product.price)}).`)}`}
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
              { icon: Truck, text: "2-5 day delivery" },
              { icon: RotateCcw, text: "7-day returns" },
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
                <div className="space-y-2">
                  {product.description && <p>{product.description}</p>}
                  {product.fabric && (
                    <p>
                      <span className="font-semibold text-gray-800">Fabric:</span>{" "}
                      {product.fabric}
                    </p>
                  )}
                  {product.careGuide && (
                    <p>
                      <span className="font-semibold text-gray-800">Care:</span>{" "}
                      {product.careGuide}
                    </p>
                  )}
                  {product.tags && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {product.tags.split(",").map((tag) => (
                        <span
                          key={tag}
                          className="bg-gray-100 text-gray-600 text-xs px-2 py-1"
                        >
                          {tag.trim()}
                        </span>
                      ))}
                    </div>
                  )}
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
      {stickyVisible && !outOfStock && (
        <div className="fixed bottom-0 left-0 right-0 z-[100] md:hidden bg-white border-t border-gray-200 px-4 py-3 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold truncate">{product.name}</p>
              <p className="text-sm font-black text-brand-black">{formatPrice(product.price)}</p>
            </div>
            <button
              onClick={handleAddToCart}
              disabled={outOfStock}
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
