import { z } from "zod";

export const AI_CART_ATTRIBUTION_SOURCES = ["AI_DIRECT_ADD", "AI_PRODUCT_CLICK"] as const;
export type AiCartAttributionSource = (typeof AI_CART_ATTRIBUTION_SOURCES)[number];

export type AiAttributionPrincipal =
  | { kind: "customer"; userId: string; previousGuestHash?: string }
  | { kind: "guest"; guestSessionHash: string };

export type AiAttributionCartLine = {
  productId: unknown;
  variantId?: unknown;
  aiConversationId?: unknown;
  aiAttributionSource?: unknown;
};

export type AiAttributionCandidate = {
  conversationId: string;
  productId: string;
  variantId: string | null;
  source: AiCartAttributionSource;
};

export type ValidatedAiAttribution = {
  conversationId: string;
  productIds: string[];
  source: AiCartAttributionSource;
};

export interface AiAttributionReader {
  ownsConversation(conversationId: string, principal: AiAttributionPrincipal): Promise<boolean>;
  hasSourceEvent(input: {
    conversationId: string;
    productId: string;
    eventType: "PRODUCT_CLICK" | "ADD_TO_BAG";
  }): Promise<boolean>;
}

export const AI_ATTRIBUTION_RESOLUTION_TIMEOUT_MS = 150;

const candidateSchema = z.object({
  conversationId: z.string().trim().min(8).max(100),
  productId: z.string().trim().min(8).max(100),
  variantId: z.string().trim().min(8).max(100).nullable(),
  source: z.enum(AI_CART_ATTRIBUTION_SOURCES),
}).strict();

function sourceEvent(source: AiCartAttributionSource): "PRODUCT_CLICK" | "ADD_TO_BAG" {
  return source === "AI_DIRECT_ADD" ? "ADD_TO_BAG" : "PRODUCT_CLICK";
}

/**
 * Optional analytics must resolve within a bounded window. The operation is
 * observed after the deadline as well, so a late rejection never becomes an
 * unhandled rejection while commerce continues with the supplied fallback.
 */
export async function settleAiAttributionWithinDeadline<T>(
  operation: Promise<T>,
  fallback: T,
  timeoutMs = AI_ATTRIBUTION_RESOLUTION_TIMEOUT_MS,
): Promise<T> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    void operation.catch(() => undefined);
    return fallback;
  }

  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation.catch(() => fallback),
      new Promise<T>((resolve) => {
        timeout = setTimeout(() => resolve(fallback), timeoutMs);
      }),
    ]);
  } finally {
    if (timeout !== undefined) clearTimeout(timeout);
  }
}

/** Match only allowlisted product locations in persisted assistant presentation metadata. */
export function aiPresentationIncludesProduct(metadata: string | null, productId: string): boolean {
  if (!metadata || !/^[A-Za-z0-9_-]{5,100}$/.test(productId)) return false;
  try {
    const value = JSON.parse(metadata) as {
      products?: Array<{ id?: unknown }>;
      outfit?: { items?: Array<{ product?: { id?: unknown } }> } | null;
    };
    if (value.products?.some((product) => product?.id === productId)) return true;
    return Boolean(value.outfit?.items?.some((item) => item?.product?.id === productId));
  } catch {
    return false;
  }
}

/**
 * Extract optional analytics fields independently from checkout validation.
 * Invalid or incomplete attribution is ignored and can never invalidate a cart.
 */
export function extractAiAttributionCandidates(lines: AiAttributionCartLine[]): AiAttributionCandidate[] {
  return lines.slice(0, 30).flatMap((line) => {
    if (line.aiConversationId == null && line.aiAttributionSource == null) return [];
    const parsed = candidateSchema.safeParse({
      conversationId: line.aiConversationId,
      productId: line.productId,
      variantId: typeof line.variantId === "string" ? line.variantId : null,
      source: line.aiAttributionSource,
    });
    return parsed.success ? [parsed.data] : [];
  });
}

/**
 * Fail closed as one attribution unit: one cross-owner, forged or unavailable
 * candidate makes the entire cart unassisted. No commerce decision depends on
 * this result.
 */
export async function validateAiCartAttribution(input: {
  lines: AiAttributionCartLine[];
  principal: AiAttributionPrincipal;
  reader: AiAttributionReader;
}): Promise<ValidatedAiAttribution[]> {
  const candidates = extractAiAttributionCandidates(input.lines);
  if (!candidates.length) return [];

  try {
    const conversationIds = [...new Set(candidates.map((candidate) => candidate.conversationId))];
    const ownership = await Promise.all(conversationIds.map((conversationId) =>
      input.reader.ownsConversation(conversationId, input.principal)
    ));
    if (ownership.some((owned) => !owned)) return [];

    const sourceEvents = [...new Map(candidates.map((candidate) => {
      const event = {
        conversationId: candidate.conversationId,
        productId: candidate.productId,
        eventType: sourceEvent(candidate.source),
      };
      return [`${event.conversationId}\u001f${event.productId}\u001f${event.eventType}`, event] as const;
    })).values()];
    const matches = await Promise.all(sourceEvents.map((event) => input.reader.hasSourceEvent(event)));
    if (matches.some((matched) => !matched)) return [];
  } catch {
    return [];
  }

  const grouped = new Map<string, ValidatedAiAttribution>();
  for (const candidate of candidates) {
    const current = grouped.get(candidate.conversationId) ?? {
      conversationId: candidate.conversationId,
      productIds: [],
      source: candidate.source,
    };
    if (!current.productIds.includes(candidate.productId)) current.productIds.push(candidate.productId);
    if (candidate.source === "AI_DIRECT_ADD") current.source = "AI_DIRECT_ADD";
    grouped.set(candidate.conversationId, current);
  }
  return [...grouped.values()];
}
