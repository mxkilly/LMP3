"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { ChevronDown, ShoppingBag, Sparkles } from "lucide-react";
import { useCart } from "@/context/CartContext";
import type { LocalCartItem } from "@/types";
import type { AiOutfitResult } from "@/lib/ai/types";
import { rememberAiProductClick } from "@/lib/ai/attribution.client";

const GHS_FORMATTER = new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS", maximumFractionDigits: 2 });

function money(value: number): string {
  return GHS_FORMATTER.format(value);
}

export default function AiOutfitCard({
  outfit,
  conversationId,
  assistantName,
  selectedVariants,
  onPrompt,
  interactionReady = true,
}: {
  outfit: AiOutfitResult;
  conversationId: string | null;
  assistantName: string;
  selectedVariants: Record<string, string>;
  onPrompt: (message: string) => void;
  interactionReady?: boolean;
}) {
  const { addItem } = useCart();
  const addingRef = useRef(false);
  const [expanded, setExpanded] = useState(true);
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState("");
  const total = outfit.totalKind === "exact" && outfit.exactTotal != null ? outfit.exactTotal : outfit.startingTotal;

  function recordProductClick(productId: string) {
    if (!conversationId) return;
    rememberAiProductClick(conversationId, productId);
    void fetch("/api/ai/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId, productId, eventType: "PRODUCT_CLICK" }),
      keepalive: true,
    }).catch(() => undefined);
  }

  async function addAvailableItems() {
    if (!interactionReady || !conversationId || adding || addingRef.current) return;
    const exactItems = outfit.items.flatMap((item) => {
      const selectedId = selectedVariants[item.product.id];
      const selected = selectedId
        ? item.product.inventory.variants.find((variant) => variant.id === selectedId) ?? null
        : !item.requiresSelection ? item.selectedVariant : null;
      return selected ? [{ item, selected }] : [];
    });
    if (!exactItems.length) {
      setFeedback("Choose exact sizes and colors from the product cards first.");
      return;
    }
    addingRef.current = true;
    setAdding(true);
    setFeedback("");
    let added = 0;
    try {
      for (const { item: outfitItem, selected } of exactItems) {
        const response = await fetch("/api/ai/cart-item", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ conversationId, productId: outfitItem.product.id, variantId: selected.id, quantity: 1 }),
        });
        if (response.ok) {
          const payload = await response.json().catch(() => null) as { item?: LocalCartItem } | null;
          if (!payload?.item) continue;
          addItem(payload.item, { ...payload.item, name: outfitItem.product.name });
          added += 1;
        }
      }
      setFeedback(added
        ? `${added} exact ${added === 1 ? "item" : "items"} added.${exactItems.length < outfit.items.length ? " Choose the remaining options from their product cards." : " Recheck your bag before checkout."}`
        : "Those options changed. Ask me to recheck availability.");
    } catch {
      setFeedback(added
        ? `${added} ${added === 1 ? "item was" : "items were"} added before the connection was interrupted. Check your bag before retrying.`
        : "The outfit could not be added right now. Your bag was not changed; please try again.");
    } finally {
      addingRef.current = false;
      setAdding(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-[#d8bd75]/50 bg-[#11100e] text-white shadow-[0_18px_45px_rgba(0,0,0,0.2)]" aria-label={outfit.title}>
      <div className="flex items-start justify-between gap-3 border-b border-white/10 bg-[radial-gradient(circle_at_top_right,rgba(233,30,140,0.22),transparent_55%)] p-4">
        <div>
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-brand-gold"><Sparkles size={12} aria-hidden="true" /> LAMPSI catalogue outfit</p>
          <p className="mt-0.5 text-[10px] text-white/60">Live products styled by {assistantName}</p>
          <h3 className="mt-1 text-lg font-extrabold leading-tight">{outfit.title}</h3>
          <p className="mt-1 text-xs text-white/60">{outfit.totalKind === "starting" ? "Starting total" : "Outfit total"} · <span className="font-bold text-white">{money(total)}</span></p>
          {outfit.requestedBudget != null && <p className="mt-0.5 text-[11px] text-white/50">Budget {money(outfit.requestedBudget)} · {outfit.withinBudget ? "within budget" : "over budget"}</p>}
        </div>
        <button type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded} className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/20 text-white hover:bg-white/10" aria-label={expanded ? "Hide outfit pieces" : "View outfit pieces"}>
          <ChevronDown size={18} className={`transition-transform motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
      </div>

      {expanded && (
        <div className="space-y-2 p-3">
          {outfit.items.map((item) => (
            <Link
              key={`${item.slot}-${item.product.id}`}
              href={item.product.canonicalPath}
              onClick={(event) => {
                if (!interactionReady) {
                  event.preventDefault();
                  return;
                }
                recordProductClick(item.product.id);
              }}
              aria-disabled={!interactionReady}
              className="flex min-w-0 items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-2.5 hover:bg-white/10 aria-disabled:cursor-wait aria-disabled:opacity-60"
            >
              <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-white/10">
                {item.product.images[0] && <Image src={item.product.images[0].url} alt="" fill sizes="48px" className="object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-brand-gold">{item.slot.replace("_", " ")}</p>
                <p className="truncate text-xs font-bold">{item.product.name}</p>
                <p className="text-[11px] text-white/55">{item.priceKind === "starting" ? "From " : ""}{money(item.unitPrice)}{item.requiresSelection ? " · option needed" : ""}</p>
              </div>
            </Link>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 border-t border-white/10 p-3">
        <button type="button" disabled={!interactionReady} onClick={() => onPrompt("Show me similar alternatives for this outfit.")} className="min-h-11 rounded-lg border border-white/20 px-2 text-[10px] font-bold uppercase tracking-[0.12em] hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-45">Show alternatives</button>
        <button type="button" disabled={!interactionReady} onClick={() => onPrompt("Make this outfit cheaper while keeping the same occasion and style.")} className="min-h-11 rounded-lg border border-white/20 px-2 text-[10px] font-bold uppercase tracking-[0.12em] hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-45">Make it cheaper</button>
        <button type="button" disabled={!interactionReady} onClick={() => onPrompt("Show this outfit in a different color. Ask me which color only if needed.")} className="min-h-11 rounded-lg border border-white/20 px-2 text-[10px] font-bold uppercase tracking-[0.12em] hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-45">Change color</button>
        <button type="button" onClick={addAvailableItems} disabled={!interactionReady || !conversationId || adding} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-brand-pink px-2 text-[10px] font-bold uppercase tracking-[0.1em] hover:bg-pink-600 disabled:opacity-45"><ShoppingBag size={13} aria-hidden="true" /> {adding ? "Checking" : "Add exact items"}</button>
      </div>
      <p className="px-3 pb-3 text-[11px] text-white/60" aria-live="polite">{feedback}</p>
    </section>
  );
}
