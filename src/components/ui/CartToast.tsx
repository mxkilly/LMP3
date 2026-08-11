"use client";

import { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import Image from "next/image";
import Link from "next/link";
import { Check, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { usePublicSettings } from "@/hooks/usePublicSettings";
import { settingNumber } from "@/lib/publicSettings";
import { formatPrice } from "@/lib/utils";
import type { Product } from "@/types";
import { cartDisplaySubtotal, freeDeliveryProgress } from "@/lib/cartPresentation";

export default function CartToast() {
  const { items, notification, clearNotification, removeItem, updateQty, totalItems } = useCart();
  const [products, setProducts] = useState<Record<string, Product>>({});
  const settings = usePublicSettings();

  useEffect(() => {
    if (!notification || items.length === 0) return;
    const idSet = new Set<string>();
    for (const item of items) {
      if (!item.unitPrice) idSet.add(item.productId);
    }
    const ids = [...idSet];
    if (ids.length === 0) return;
    const controller = new AbortController();
    fetch(`/api/products?ids=${encodeURIComponent(ids.join(","))}&limit=${ids.length}`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Unable to load bag")))
      .then((payload: { products?: Product[] }) => {
        setProducts(Object.fromEntries((payload.products ?? []).map((product) => [product.id, product])));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [items, notification]);

  const lines = useMemo(() => items.map((item) => {
    const product = products[item.productId];
    const variant = product?.variants.find((candidate) => candidate.id === item.variantId);
    return {
      ...item,
      name: item.name ?? product?.name ?? "Bag item",
      slug: item.slug ?? product?.slug,
      imageUrl: item.imageUrl ?? product?.images[0]?.url,
      unitPrice: Number(item.unitPrice ?? variant?.price ?? product?.price ?? 0),
    };
  }), [items, products]);

  const subtotal = cartDisplaySubtotal(lines);
  const threshold = settingNumber(settings.free_delivery_threshold, 0, { min: 0 });
  const deliveryProgress = freeDeliveryProgress(subtotal, threshold);

  return (
    <Dialog.Root open={Boolean(notification)} onOpenChange={(open) => !open && clearNotification()}>
      <Dialog.Portal>
        <Dialog.Overlay className="store-dialog-overlay fixed inset-0 z-[220] bg-black/45" />
        <Dialog.Content className="store-dialog-content fixed inset-x-0 bottom-0 z-[221] flex max-h-[88vh] flex-col rounded-t-2xl bg-white shadow-2xl focus:outline-none sm:inset-x-auto sm:bottom-auto sm:right-4 sm:top-20 sm:w-[min(420px,calc(100vw-2rem))] sm:rounded-lg">
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-4 sm:px-5">
            <div>
              <Dialog.Title className="flex items-center gap-2 text-base font-black uppercase tracking-tight">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-green-100 text-green-700"><Check size={15} /></span>
                Added to Bag
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-gray-500">Your bag has {totalItems} item{totalItems === 1 ? "" : "s"}.</Dialog.Description>
            </div>
            <Dialog.Close className="flex h-11 w-11 items-center justify-center rounded-full text-gray-600 transition-colors hover:bg-gray-100" aria-label="Close bag">
              <X size={20} />
            </Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
            {lines.map((line) => (
              <div key={`${line.productId}-${line.variantId ?? "default"}`} className="grid grid-cols-[72px_minmax(0,1fr)] gap-3">
                <div className="relative aspect-[3/4] overflow-hidden rounded-sm bg-gray-100">
                  {line.imageUrl ? <Image src={line.imageUrl} alt="" fill className="object-cover" sizes="72px" /> : <ShoppingBag className="absolute inset-0 m-auto text-gray-300" size={22} />}
                </div>
                <div className="min-w-0">
                  {line.slug ? <Link href={`/product/${line.slug}`} onClick={clearNotification} className="line-clamp-2 text-sm font-semibold leading-snug hover:underline">{line.name}</Link> : <p className="text-sm font-semibold">{line.name}</p>}
                  <p className="mt-1 text-xs text-gray-500">
                    {[line.color, line.size ? `Size ${line.size}` : ""].filter(Boolean).join(" · ") || "Standard option"}
                  </p>
                  <p className="mt-1 text-sm font-bold">{formatPrice(line.unitPrice)}</p>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <div className="flex items-center rounded-sm border border-gray-300">
                      <button type="button" onClick={() => updateQty(line.productId, line.quantity - 1, line.variantId)} className="flex h-10 w-10 items-center justify-center hover:bg-gray-100" aria-label={`Decrease ${line.name} quantity`}><Minus size={13} /></button>
                      <span className="min-w-7 text-center text-xs font-bold" aria-label={`Quantity ${line.quantity}`}>{line.quantity}</span>
                      <button type="button" onClick={() => updateQty(line.productId, line.quantity + 1, line.variantId)} className="flex h-10 w-10 items-center justify-center hover:bg-gray-100" aria-label={`Increase ${line.name} quantity`}><Plus size={13} /></button>
                    </div>
                    <button type="button" onClick={() => { removeItem(line.productId, line.variantId); if (items.length === 1) clearNotification(); }} className="flex h-10 w-10 items-center justify-center text-gray-500 hover:text-brand-red" aria-label={`Remove ${line.name}`}><Trash2 size={16} /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-gray-100 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-5 sm:pb-5">
            {deliveryProgress && (
              <div className="mb-4">
                <p className="text-xs font-semibold text-gray-700">{deliveryProgress.unlocked ? "You've unlocked free delivery" : `You're ${formatPrice(deliveryProgress.remaining)} away from free delivery`}</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100" aria-hidden="true"><div className="h-full rounded-full bg-brand-gold transition-[width] duration-300" style={{ width: `${deliveryProgress.percent}%` }} /></div>
              </div>
            )}
            <div className="mb-4 flex items-center justify-between text-sm"><span className="text-gray-600">Subtotal</span><strong className="text-base">{formatPrice(subtotal)}</strong></div>
            <div className="grid grid-cols-2 gap-2">
              <Link href="/cart" onClick={clearNotification} className="btn-outline min-h-12 px-3 text-center text-[10px]">View Bag</Link>
              <Link href="/checkout" onClick={clearNotification} className="btn-primary min-h-12 px-3 text-center text-[10px]">Checkout</Link>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
