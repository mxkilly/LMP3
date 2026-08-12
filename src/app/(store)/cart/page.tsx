"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Trash2, Plus, Minus, ShoppingBag } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatPrice } from "@/lib/utils";
import { calculateDeliveryFee, roundMoney } from "@/lib/commerceRules";
import { PUBLIC_SETTING_DEFAULTS, settingNumber } from "@/lib/publicSettings";
import type { Product } from "@/types";
import { Skeleton } from "@/components/ui/Skeleton";

interface CartProductMap {
  [productId: string]: Product;
}

interface PublicSettings {
  delivery_standard: number;
  free_delivery_threshold: number;
}

const SETTINGS_DEFAULTS: PublicSettings = {
  delivery_standard: settingNumber(PUBLIC_SETTING_DEFAULTS.delivery_standard, 0, { min: 0 }),
  free_delivery_threshold: settingNumber(PUBLIC_SETTING_DEFAULTS.free_delivery_threshold, 0, { min: 0 }),
};

export default function CartPage() {
  const { items, removeItem, updateQty, clearCart } = useCart();
  const [products, setProducts]   = useState<CartProductMap>({});
  const [loading, setLoading]     = useState(true);
  const [loadError, setLoadError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [siteSettings, setSiteSettings] = useState<PublicSettings>(SETTINGS_DEFAULTS);

  useEffect(() => {
    // Fetch delivery settings
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data) => {
        const settings = data?.settings ?? {};
        setSiteSettings({
          delivery_standard: settingNumber(settings.delivery_standard, SETTINGS_DEFAULTS.delivery_standard, { min: 0 }),
          free_delivery_threshold: settingNumber(settings.free_delivery_threshold, SETTINGS_DEFAULTS.free_delivery_threshold, { min: 0 }),
        });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (items.length === 0) {
      if (Object.keys(products).length > 0) setProducts({});
      setLoadError("");
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    const ids = [...new Set(items.map((i) => i.productId))];
    const missingIds = ids.filter((id) => !products[id]);
    if (missingIds.length === 0) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError("");
    fetch(`/api/products?ids=${encodeURIComponent(missingIds.join(","))}&limit=${missingIds.length}`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Unable to load bag items.")))
      .then(({ products: results = [] }: { products?: Product[] }) => {
        const map: CartProductMap = {};
        results.forEach((product) => {
          map[product.id] = product;
        });
        setProducts((current) => ({ ...current, ...map }));
      })
      .catch((caught: unknown) => {
        if (caught instanceof DOMException && caught.name === "AbortError") return;
        setLoadError("Your bag items could not be refreshed.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [items, loadAttempt, products]);

  const subtotal = roundMoney(items.reduce((sum, item) => {
    const product = products[item.productId];
    if (!product) return sum;
    const variant = product.variants.find((v) => v.id === item.variantId);
    const price = variant?.price ?? product.price;
    return sum + Number(price) * item.quantity;
  }, 0));

  const { delivery_standard: standardFee, free_delivery_threshold: freeThreshold } = siteSettings;
  const deliveryFee = calculateDeliveryFee({
    subtotal,
    deliveryMethod: "standard",
    standardFee,
    expressFee: standardFee,
    pickupFee: 0,
    freeDeliveryThreshold: freeThreshold,
  });
  const toFreeDelivery = Math.max(0, roundMoney(freeThreshold - subtotal));
  const total = roundMoney(subtotal + deliveryFee);

  if (loading) {
    return (
      <div className="container-store py-10" aria-busy="true" aria-label="Loading bag">
        <div className="mx-auto max-w-3xl space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="grid grid-cols-[80px_minmax(0,1fr)] gap-4 border-b pb-4"><Skeleton className="aspect-[3/4] w-20" /><div className="space-y-3 py-1"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-3 w-1/3" /><Skeleton className="h-10 w-32" /></div></div>
          ))}
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="container-store py-20 text-center" role="alert">
        <p className="text-xl font-bold">{loadError}</p>
        <p className="mt-2 text-sm text-gray-500">Check your connection and try again.</p>
        <button type="button" onClick={() => setLoadAttempt((attempt) => attempt + 1)} className="btn-primary mt-6">Retry</button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container-store py-20 text-center">
        <ShoppingBag size={64} className="mx-auto text-gray-200 mb-4" />
        <h1 className="text-2xl font-black mb-2">Your bag is empty</h1>
        <p className="text-gray-500 mb-8">Start shopping to fill it up</p>
        <Link href="/shop" className="btn-primary">
          Shop Now
        </Link>
      </div>
    );
  }

  return (
    <div className="container-store py-8">
      <h1 className="section-heading mb-6">Your Cart ({items.length})</h1>

      {/* Free delivery progress */}
      {toFreeDelivery > 0 && (
        <div className="bg-brand-gold/10 border border-brand-gold/30 px-4 py-3 mb-6">
          <p className="text-sm text-brand-gold-dark font-semibold">
            Add{" "}
            <span className="font-black">{formatPrice(toFreeDelivery)}</span>{" "}
            more for FREE delivery!
          </p>
          <div className="mt-2 h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full bg-brand-gold transition-[width]"
              style={{ width: `${freeThreshold > 0 ? Math.min(100, (subtotal / freeThreshold) * 100) : 100}%` }}
            />
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Items */}
        <div className="lg:col-span-2 space-y-4">
          {items.map((item) => {
            const product = products[item.productId];
            if (!product) return null;
            const variant = product.variants.find((v) => v.id === item.variantId);
            const price   = variant?.price ?? product.price;
            const image   = product.images[0]?.url;

            return (
              <div
                key={`${item.productId}-${item.variantId}`}
                className="flex gap-4 border-b pb-4"
              >
                {/* Image */}
                <Link
                  href={`/product/${product.slug}`}
                  className="relative flex-shrink-0 w-24 h-32 bg-gray-100 overflow-hidden"
                >
                  {image && (
                    <Image
                      src={image}
                      alt={product.name}
                      fill
                      quality={80}
                      className="object-contain"
                      sizes="96px"
                    />
                  )}
                </Link>

                {/* Info */}
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <Link
                    href={`/product/${product.slug}`}
                    className="font-semibold text-sm leading-snug hover:underline"
                  >
                    {product.name}
                  </Link>
                  <div className="text-xs text-gray-500 space-x-2">
                    {item.size  && <span>Size: {item.size}</span>}
                    {item.color && <span>Color: {item.color}</span>}
                  </div>
                  <p className="font-bold text-sm">{formatPrice(price)}</p>

                  <div className="mt-auto flex flex-wrap items-center gap-3">
                    <div className="flex items-center border border-gray-300">
                      <button
                        type="button"
                        onClick={() => updateQty(item.productId, item.quantity - 1, item.variantId)}
                        className="flex h-10 w-10 items-center justify-center hover:bg-gray-100"
                        aria-label="Decrease quantity"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="px-3 text-sm font-semibold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.productId, item.quantity + 1, item.variantId)}
                        className="flex h-10 w-10 items-center justify-center hover:bg-gray-100"
                        aria-label="Increase quantity"
                      >
                        <Plus size={12} />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.productId, item.variantId)}
                      className="flex h-10 w-10 items-center justify-center text-gray-400 transition-colors hover:text-brand-red"
                      aria-label={`Remove ${product.name}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {/* Line total */}
                <div className="text-right">
                  <p className="font-bold">{formatPrice(price * item.quantity)}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Order summary */}
        <div className="lg:col-span-1">
          <div className="border border-gray-200 p-6 space-y-4 sticky top-24">
            <h2 className="font-black text-lg uppercase tracking-wide">Order Summary</h2>

            {/* Coupon hint — real validation happens at checkout */}
            <div className="bg-gray-50 border border-gray-200 px-3 py-2.5 text-xs text-gray-500">
              Have a coupon or gift card? Apply it on the checkout page.
            </div>

            {/* Totals */}
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">
                  Delivery{" "}
                  <span className="text-xs text-gray-400">(standard est.)</span>
                </span>
                <span>
                  {deliveryFee === 0 ? (
                    <span className="text-green-600 font-semibold">FREE</span>
                  ) : (
                    formatPrice(deliveryFee)
                  )}
                </span>
              </div>
              <div className="border-t pt-2 flex justify-between font-black text-base">
                <span>Total</span>
                <span>{formatPrice(total)}</span>
              </div>
              <p className="text-xs text-gray-400">
                Final delivery cost confirmed at checkout based on selected method.
              </p>
            </div>

            <Link href="/checkout" className="btn-primary w-full text-center block py-4">
              Proceed to Checkout
            </Link>

            <p className="text-xs text-gray-400 text-center">
              Secure checkout · Pay on Delivery
            </p>

            <button
              onClick={clearCart}
              className="text-xs text-gray-400 hover:text-brand-red underline w-full text-center"
            >
              Clear cart
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
