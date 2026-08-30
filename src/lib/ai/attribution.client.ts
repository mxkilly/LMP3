import type { AiCartAttributionSource } from "@/lib/ai/commerceAttribution";

const STORAGE_KEY = "lampsi_ai_product_attribution";
const MAX_AGE_MS = 2 * 60 * 60 * 1_000;

type StoredAttribution = {
  conversationId: string;
  productId: string;
  source: "AI_PRODUCT_CLICK";
  createdAt: number;
};

function validIdentifier(value: unknown): value is string {
  return typeof value === "string" && value.length >= 8 && value.length <= 100;
}

function readStored(): StoredAttribution[] {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter((candidate): candidate is StoredAttribution => {
      if (!candidate || typeof candidate !== "object") return false;
      const value = candidate as Partial<StoredAttribution>;
      return validIdentifier(value.conversationId)
        && validIdentifier(value.productId)
        && value.source === "AI_PRODUCT_CLICK"
        && typeof value.createdAt === "number"
        && now - value.createdAt >= 0
        && now - value.createdAt <= MAX_AGE_MS;
    }).slice(0, 8);
  } catch {
    return [];
  }
}

/** Called synchronously from a recommended-product link before navigation. */
export function rememberAiProductClick(conversationId: string, productId: string): void {
  if (!validIdentifier(conversationId) || !validIdentifier(productId)) return;
  try {
    const current = readStored().filter((candidate) => candidate.productId !== productId);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify([
      { conversationId, productId, source: "AI_PRODUCT_CLICK", createdAt: Date.now() },
      ...current,
    ].slice(0, 8)));
  } catch {
    // Attribution is always optional and must never affect navigation.
  }
}

export function getAiProductClickAttribution(productId: string): {
  aiConversationId: string;
  aiAttributionSource: AiCartAttributionSource;
} | null {
  if (!validIdentifier(productId)) return null;
  const match = readStored().find((candidate) => candidate.productId === productId);
  return match
    ? { aiConversationId: match.conversationId, aiAttributionSource: match.source }
    : null;
}

/**
 * Record a click-through Add-to-Bag without delaying or deciding the cart
 * mutation. The returned candidate remains subject to checkout-side ownership
 * and source-event validation.
 */
export function recordAiClickThroughAddToBag(productId: string): ReturnType<typeof getAiProductClickAttribution> {
  const attribution = getAiProductClickAttribution(productId);
  if (!attribution) return null;

  try {
    void fetch("/api/ai/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        conversationId: attribution.aiConversationId,
        productId,
        eventType: "ADD_TO_BAG",
      }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Analytics is observational and must never affect Add-to-Bag.
  }

  return attribution;
}
