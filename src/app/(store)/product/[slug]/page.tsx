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
  RotateCcw,
  Shield,
  Minus,
  Plus,
  Bell,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { formatPrice, getDiscountPercent } from "@/lib/utils";
import { genericSizeFinderSupported, hasSizeFinderMeasurements } from "@/lib/sizeFinder";
import ProductCard from "@/components/products/ProductCard";
import ProductGrid from "@/components/products/ProductGrid";
import ProductGallery from "@/components/products/ProductGallery";
import ProductShare from "@/components/products/ProductShare";
import ProductReviews from "@/components/products/ProductReviews";
import DeliveryPreview from "@/components/products/DeliveryPreview";
import FitDetails from "@/components/products/FitDetails";
import { EDIT_TITLES } from "@/lib/styleEdits";
import SizeFinder from "@/components/products/SizeFinder";
import ProductVisualization from "@/components/products/ProductVisualization";
import SizeGuideModal from "@/components/ui/SizeGuideModal";
import type { Product } from "@/types";
import { BrandedMediaSkeleton, Skeleton } from "@/components/ui/Skeleton";
import { usePublicSettings } from "@/hooks/usePublicSettings";
import { normalizeWhatsAppNumber } from "@/lib/publicSettings";
import { findExactVariant, uniqueVariantValues } from "@/lib/productVariants";
import { productSwatchStyle } from "@/lib/productSwatches";
import { getAiProductClickAttribution, recordAiClickThroughAddToBag } from "@/lib/ai/attribution.client";
import {
  analyticsConsentGranted,
  discoveryRequestHeaders,
  recordProductInteraction,
} from "@/lib/productDiscovery.client";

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
    if (!analyticsConsentGranted(window.localStorage)) return;
    const key = `lampsi_product_visit_${productId}_${new Date().toISOString().slice(0, 10)}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    void fetch("/api/analytics/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId }),
      keepalive: true,
    });
    recordProductInteraction(productId, "PRODUCT_VIEW");
  } catch {
    // Analytics must never affect shopping.
  }
}

export default function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [outfit, setOutfit] = useState<Product[]>([]);
  const [hasSimilar, setHasSimilar] = useState(false);
  const [recentlyViewed, setRecentlyViewed] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [quantity, setQuantity] = useState(1);
  const [addedToCart, setAddedToCart] = useState(false);
  const [activeTab, setActiveTab] = useState<"details" | "reviews">("details");
  const [notifyEmail, setNotifyEmail] = useState("");
  const [notifySent, setNotifySent] = useState(false);
  const [notifyErr, setNotifyErr] = useState("");
  const [notifyLoading, setNotifyLoading] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [sizeFinderOpen, setSizeFinderOpen] = useState(false);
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
    fetch(`/api/products/${encodeURIComponent(slug)}`, {
      signal: controller.signal,
      headers: discoveryRequestHeaders(),
    })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error(response.status === 404 ? "Product not found." : "Unable to load this product.")))
      .then(({ product: p, related: rel, outfit, hasSimilar }) => {
        if (controller.signal.aborted) return;
        setOutfit(outfit ?? []);
        setHasSimilar(Boolean(hasSimilar));
        setProduct(p);
        setRelated(rel || []);
        const firstAvailable = p?.variants.find((variant: Product["variants"][number]) => variant.stock > 0) ?? p?.variants[0];
        // A variant may list several sizes in one row. Defaulting to its raw
        // value would put "S, M, L, XL" in the label and leave every button
        // unselected, so take the first size the selector actually offers.
        const offeredSizes = p ? uniqueVariantValues(p.variants, "size") : [];
        setSelectedSize(
          offeredSizes.find((option) => option.available)?.value ??
            offeredSizes[0]?.value ??
            firstAvailable?.size ??
            "",
        );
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
        recordProductInteraction(product.id, "NOTIFY_ME");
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
            <BrandedMediaSkeleton className="aspect-[3/4] w-full" />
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

  // Don't offer a finder for accessories or for garments whose currently
  // purchasable sizes have no usable measurements yet.
  const sizeFinderSupported = genericSizeFinderSupported(
    categoryPath.map((category) => category.name),
    product.name,
  ) && hasSizeFinderMeasurements(
    product.sizeMeasurements ?? [],
    sizes.filter((size) => size.available && size.compatible).map((size) => size.value),
  );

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

  function handleAddToCart() {
    if (!selectedVariant || selectedVariant.stock <= 0) return;
    const aiAttribution = getAiProductClickAttribution(product!.id);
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
        ...(aiAttribution ?? {}),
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
    if (aiAttribution) recordAiClickThroughAddToBag(product!.id);
    recordProductInteraction(product!.id, "ADD_TO_BAG");
    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 2000);
  }

  function handleWishlistToggle() {
    if (!wishlisted) recordProductInteraction(product!.id, "WISHLIST_ADD");
    toggle(product!.id);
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
        <ProductGallery images={product.images} productId={product.id} productName={product.name} discountPercent={discountPercent} />

        {/* Details */}
        <div className="flex min-w-0 flex-col md:sticky md:top-24 md:self-start">
          {/* Name + rating */}
          <div className="mb-2">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-brand-pink">LAMPSI{currentCategory && ` / ${currentCategory.name}`}</p>
              <ProductShare productId={product.id} slug={product.slug} title={product.name} />
            </div>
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
            <h1 className="break-words text-xl font-black leading-tight text-brand-black sm:text-2xl xl:text-[2rem]">{product.name}</h1>
          </div>

          {/* Price */}
          <div className="mb-5 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-gray-200 pb-5">
            <span className="text-2xl font-bold text-brand-black">
              {formatPrice(currentPrice)}
            </span>
            {discountPercent > 0 && (
              <span className="text-lg text-gray-400 line-through">
                {formatPrice(product.comparePrice)}
              </span>
            )}
            {discountPercent > 0 && (
              <span className="badge-sale">Save {discountPercent}%</span>
            )}
          </div>

          {product.photoDetail && <p className="mb-3 text-sm leading-6 text-gray-700"><strong>{product.images.length > 1 ? "Cover photo:" : "In the photo:"}</strong> {product.photoDetail}</p>}
          {(outfit.length > 0 || hasSimilar) && <div className="mb-2 flex flex-wrap gap-x-5 text-xs font-bold underline underline-offset-4">
            {outfit.length > 0 && <a className="inline-flex min-h-10 items-center" href="#outfit">Complete the look</a>}
            {hasSimilar && <a className="inline-flex min-h-10 items-center" href="#similar">Shop similar</a>}
          </div>}
          <ProductVisualization
            enabled={settings.ai_product_visualization_enabled === "true"}
            productId={product.id}
            productName={product.name}
            sourceImageId={product.images[0]?.id}
            categoryPath={categoryPath.map((category) => category.name)}
            tags={product.tags}
          />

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
                      <span className="block h-full w-full rounded-full border border-black/10" style={productSwatchStyle(sample)} />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Size selector */}
          {sizes.length > 0 && (
            <div className="mb-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-widest">
                  Size: <span className="font-normal normal-case">{selectedSize}</span>
                </p>
                <div className="flex items-center gap-2 text-xs font-semibold">
                  {sizeFinderSupported && (
                    <>
                      <button type="button" onClick={() => setSizeFinderOpen(true)} className="underline decoration-brand-pink underline-offset-4 hover:text-brand-pink">Find Your Size</button>
                      <span aria-hidden="true" className="text-gray-300">|</span>
                    </>
                  )}
                  <button type="button" onClick={() => setSizeGuideOpen(true)} className="text-gray-500 underline underline-offset-4 transition-colors hover:text-brand-black">View Size Guide</button>
                </div>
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

          {sizes.length > 0 && genericSizeFinderSupported(categoryPath.map(category => category.name), product.name) &&
            <div className="mb-4">
              <FitDetails product={product} selected={selectedSize} whatsapp={whatsappNumber}
                sizes={sizes.filter(size => size.available && size.compatible).map(size => size.value)}
                onReviews={() => {
                  setActiveTab("reviews");
                  document.getElementById("product-information")?.scrollIntoView({ block: "start" });
                }} />
            </div>}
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
              className={`flex min-h-14 w-full flex-1 items-center justify-center gap-2 rounded-full py-4 text-sm font-bold uppercase tracking-widest transition-colors ${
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
              onClick={handleWishlistToggle}
              className={`min-h-14 min-w-14 rounded-full border-2 px-4 ${
                wishlisted
                  ? "border-brand-red text-brand-red"
                  : "btn-sweep btn-sweep-left btn-sweep-pink border-gray-300 text-gray-600"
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
              className="btn-sweep btn-sweep-diagonal btn-sweep-whatsapp mb-6 flex items-center justify-center gap-2 border border-green-500 py-3 text-sm font-semibold text-green-600"
            >
              <MessageCircle size={16} /> Ask about this item on WhatsApp
            </a>
          )}

          {/* Delivery and return details are linked to the published policies. */}
          <div className="mb-6 divide-y divide-gray-200 border-y border-gray-200">
            <DeliveryPreview settings={settings} subtotal={currentPrice * quantity} whatsapp={whatsappNumber} />
            <Link href="/refund-cancellation-policy" className="group flex min-h-16 items-center gap-3 py-3 focus-visible:outline-2 focus-visible:outline-brand-pink">
              <RotateCcw size={20} className="shrink-0 text-brand-black" aria-hidden="true" />
              <span className="min-w-0 flex-1"><span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-gray-500">Returns &amp; refunds</span><span className="mt-0.5 block text-sm font-semibold text-brand-black">See our {settings.returns_window_days}-day return policy</span></span>
              <ChevronRight size={16} className="shrink-0 text-gray-400 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <div className="flex min-h-14 items-center gap-3 py-3">
              <Shield size={20} className="shrink-0 text-brand-black" aria-hidden="true" />
              <span className="text-sm font-semibold text-gray-700">Secure checkout · Human support available</span>
            </div>
          </div>

          {/* Tabs: details / reviews */}
          <div className="scroll-mt-32 border-t" id="product-information">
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
                      {product.description && <p>{product.description}</p>}
                      {currentCategory && <p>Collection: <Link className="font-semibold underline" href={`/category/${currentCategory.slug}`}>{currentCategory.name}</Link></p>}
                      {sizes.length > 0 && <p>Listed sizes: {sizes.map(option => option.value).join(" · ")}</p>}
                      {colors.length > 0 && <p>Colours: {colors.map(option => option.value).join(" · ")}</p>}
                      {!colors.length && product.photoColour && <p>Cover photo colour: {product.photoColour}. Confirm the shade with support before ordering.</p>}
                      {product.occasions?.map(label => <Link key={label} className="mr-4 inline-flex min-h-10 items-center text-xs font-bold underline" href={`/shop?occasion=${encodeURIComponent(label)}`}>Shop {EDIT_TITLES[label]} →</Link>)}
                      {product.tags && <div className="flex flex-wrap gap-1.5">{product.tags.split(",").filter(tag => !/^\s*(look|photo):/i.test(tag)).map((tag) => <span key={tag} className="bg-gray-100 px-2 py-1 text-xs text-gray-600">{tag.trim()}</span>)}</div>}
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
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between font-bold text-gray-900 marker:content-none">Shipping &amp; Delivery <span className="text-lg font-normal transition-transform group-open:rotate-45">+</span></summary>
                    <div className="space-y-2 pb-4"><p>{settings.delivery_standard_estimate}</p><Link href="/delivery-policy" className="font-semibold underline underline-offset-4">View Delivery Policy</Link></div>
                  </details>
                  <details className="group py-1">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between font-bold text-gray-900 marker:content-none">Returns <span className="text-lg font-normal transition-transform group-open:rotate-45">+</span></summary>
                    <div className="space-y-2 pb-4"><p>Returns are accepted within at least {settings.returns_window_days} days, subject to the refund and cancellation policy.</p><Link href="/refund-cancellation-policy" className="font-semibold underline underline-offset-4">Refund &amp; Cancellation Policy</Link></div>
                  </details>
                </div>
              ) : (
                <ProductReviews productId={product.id} />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Related products — complete the look */}
      {outfit.length > 0 && (
        <section id="outfit" className="mt-12 scroll-mt-32 border-t border-gray-200 pt-8">
          <p className="mb-2 text-xs font-bold uppercase tracking-[.2em] text-brand-pink">Complete the look</p>
          <h2 className="section-heading mb-6">Style it with</h2>
          <ProductGrid products={outfit} priorityCount={0} />
        </section>
      )}
      {related.length > 0 && (
        <div id="similar" className="mt-12 scroll-mt-32">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <h2 className="section-heading">{hasSimilar ? "Similar styles" : "You may also like"}</h2>
            <Link
              href={currentCategory ? `/category/${currentCategory.slug}` : "/shop"}
              className="text-xs font-bold uppercase tracking-widest text-brand-black border-b border-brand-black pb-0.5 transition-colors whitespace-nowrap hover:text-brand-pink hover:border-brand-pink"
            >
              View all →
            </Link>
          </div>
          <div className="lampsi-scroll-x flex gap-4 overflow-x-auto pb-2">
            {related.map((product) => (
              <div key={product.id} className="shrink-0 w-[200px] sm:w-[220px]">
                <ProductCard key={product.id} product={product} variant="strip" imageSizes="(max-width: 640px) 200px, 220px" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recently viewed */}
      {recentlyViewed.length > 0 && (
        <div className="mt-16">
          <h2 className="section-heading mb-6">Recently Viewed</h2>
          <ProductGrid products={recentlyViewed} priorityCount={0} />
        </div>
      )}

      {/* Size Guide Modal */}
      <SizeFinder
        open={sizeFinderOpen}
        onOpenChange={setSizeFinderOpen}
        productId={product.id}
        productName={product.name}
        categoryPath={categoryPath.map((category) => category.name)}
        measurements={product.sizeMeasurements ?? []}
        availableSizes={sizes.filter((size) => size.available && size.compatible).map((size) => size.value)}
        onViewSizeGuide={() => setSizeGuideOpen(true)}
        onSelectSize={selectSize}
      />
      <SizeGuideModal open={sizeGuideOpen} onClose={() => setSizeGuideOpen(false)} />

      {/* Sticky mobile add-to-cart bar */}
      {stickyVisible && canAddToCart && (
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-gray-200 bg-white p-3 shadow-[0_-10px_32px_-16px_rgba(0,0,0,0.25)] lg:hidden">
          <div className="flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="truncate text-[10px] font-bold uppercase tracking-[0.1em] text-gray-600">{[selectedSize && `Size ${selectedSize}`, selectedColor, product.name].filter(Boolean).join(" · ")}</p>
              <p className="text-sm font-black text-brand-black">{formatPrice(currentPrice)}</p>
            </div>
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!canAddToCart}
              className={`flex min-h-11 flex-shrink-0 items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-all ${
                addedToCart
                  ? "bg-green-600 text-white"
                  : "btn-primary"
              }`}
            >
              <ShoppingBag size={14} />
              {addedToCart ? "Added!" : "Add to Cart"}
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
