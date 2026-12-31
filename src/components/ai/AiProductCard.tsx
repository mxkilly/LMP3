"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ArrowUpRight, ShoppingBag } from "lucide-react";
import { useCart } from "@/context/CartContext";
import type { LocalCartItem } from "@/types";
import type { AiCatalogProduct } from "@/lib/ai/types";
import { rememberAiProductClick } from "@/lib/ai/attribution.client";
import { sizeTokens } from "@/lib/productVariants";

const GHS_FORMATTER = new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS", minimumFractionDigits: 0, maximumFractionDigits: 2 });

function money(value: number): string {
  return GHS_FORMATTER.format(value);
}

function variantLabel(variant: AiCatalogProduct["inventory"]["variants"][number]): string {
  const option = [variant.size, variant.color].filter(Boolean).join(" · ") || "Standard";
  return `${option} — ${money(variant.unitPrice)} (${variant.stock} available)`;
}

function CatalogPrice({ price }: { price: AiCatalogProduct["price"] }) {
  return (
    <div className="mt-1 flex flex-wrap items-baseline gap-2">
      <span className="text-sm font-bold text-brand-pink">{price.isRange ? "From " : ""}{money(price.min)}</span>
      {price.compareAt != null && price.compareAt > price.min && (
        <span className="text-[11px] text-neutral-500 line-through">{money(price.compareAt)}</span>
      )}
      {!!price.discountPercent && <span className="rounded-full bg-pink-50 px-2 py-0.5 text-[10px] font-bold text-brand-pink">-{price.discountPercent}%</span>}
    </div>
  );
}

export default function AiProductCard({
  product,
  conversationId,
  onVariantSelect,
  interactionReady = true,
}: {
  product: AiCatalogProduct;
  conversationId: string | null;
  onVariantSelect?: (productId: string, variantId: string) => void;
  interactionReady?: boolean;
}) {
  const { addItem } = useCart();
  const addingRef = useRef(false);
  const variants = product.inventory.variants;
  const initialVariant = variants.length === 1 ? variants[0].id : "";
  const [variantId, setVariantId] = useState(initialVariant);
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState("");
  const selected = useMemo(() => variants.find((variant) => variant.id === variantId) ?? null, [variantId, variants]);
  const [size, setSize] = useState("");
  const sizes = sizeTokens(selected?.size);
  const needsSize = sizes.length > 1 && !sizes.includes(size);

  async function addToBag() {
    if (!interactionReady || !conversationId || !selected || needsSize || adding || addingRef.current) return;
    addingRef.current = true;
    setAdding(true);
    setFeedback("");
    try {
      const response = await fetch("/api/ai/cart-item", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, productId: product.id, variantId: selected.id, quantity: 1, size: size || undefined }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null) as { error?: string } | null;
        throw new Error(payload?.error || "This option could not be added.");
      }
      const payload = await response.json().catch(() => null) as { item?: LocalCartItem } | null;
      if (!payload?.item) throw new Error("This option could not be added.");
      addItem(payload.item, { ...payload.item, name: product.name });
      setFeedback("Added to bag.");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "This option could not be added.");
    } finally {
      addingRef.current = false;
      setAdding(false);
    }
  }

  function recordClick() {
    if (!conversationId) return;
    rememberAiProductClick(conversationId, product.id);
    void fetch("/api/ai/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId, productId: product.id, eventType: "PRODUCT_CLICK" }),
      keepalive: true,
    }).catch(() => undefined);
  }

  return (
    <article className="min-w-0 overflow-hidden rounded-xl border border-black/10 bg-white shadow-[0_8px_28px_rgba(0,0,0,0.06)]">
      <p className="border-b border-black/5 bg-neutral-50 px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.16em] text-brand-pink">LAMPSI product · Live catalogue</p>
      <div className="flex gap-3 p-3">
        <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-neutral-100">
          {product.images[0] ? (
            <Image src={product.images[0].url} alt={product.images[0].alt || product.name} fill sizes="80px" className="object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-[10px] font-bold uppercase tracking-wider text-neutral-400">LAMPSI</div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm font-extrabold leading-snug text-neutral-950">{product.name}</p>
          <CatalogPrice price={product.price} />
          <p className="mt-1 text-[11px] text-emerald-700">In stock · {product.inventory.availableSizes.length ? `${product.inventory.availableSizes.join(", ")} sizes` : "available"}</p>
          <Link
            href={product.canonicalPath}
            onClick={(event) => {
              if (!interactionReady) {
                event.preventDefault();
                return;
              }
              recordClick();
            }}
            aria-disabled={!interactionReady}
            className="mt-2 inline-flex min-h-8 items-center gap-1 text-[11px] font-bold uppercase tracking-[0.12em] text-neutral-800 underline decoration-neutral-300 underline-offset-4 hover:text-brand-pink"
            aria-label={`View ${product.name}`}
          >
            View product <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="border-t border-black/5 bg-neutral-50 p-3">
        {variants.length > 1 && (
          <label className="mb-2 block text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-600">
            Choose exact option
            <select
              value={variantId}
              onChange={(event) => {
                setVariantId(event.target.value);
                setSize("");
                setFeedback("");
                onVariantSelect?.(product.id, event.target.value);
              }}
              className="mt-1 min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-900"
              aria-label={`Choose an available size and color for ${product.name}`}
            >
              <option value="">Select size / color</option>
              {variants.map((variant) => <option key={variant.id} value={variant.id}>{variantLabel(variant)}</option>)}
            </select>
          </label>
        )}
        {sizes.length > 1 && <select aria-label={`Size for ${product.name}`} value={size}
          className="mb-2 min-h-11 w-full border border-neutral-300 bg-white px-3 text-sm"
          onChange={event => { setSize(event.target.value); setFeedback(""); }}>
          <option value="">Choose size</option>
          {sizes.map(label => <option key={label}>{label}</option>)}
        </select>}
        <button
          type="button"
          onClick={addToBag}
          disabled={!interactionReady || !conversationId || !selected || adding || needsSize}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-neutral-950 px-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-white transition-colors hover:bg-brand-pink disabled:cursor-not-allowed disabled:opacity-45"
          aria-label={`Add selected ${product.name} option to bag`}
        >
          <ShoppingBag size={14} aria-hidden="true" /> {adding ? "Checking..." : "Add to bag"}
        </button>
        <p className="mt-1 min-h-4 text-[11px] text-neutral-600" aria-live="polite">{feedback}</p>
      </div>
    </article>
  );
}
