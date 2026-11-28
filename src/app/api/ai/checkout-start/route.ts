import { after, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordAiCheckoutStarted, resolveAiCartAttribution } from "@/lib/ai/attribution.server";
import { hashClientAddress } from "@/lib/ai/security";
import { getClientIp, LIMITS, rateLimit } from "@/lib/rateLimit";
import { parseBoundedJsonRequest } from "@/lib/boundedJson";

export const runtime = "nodejs";

const MAX_AI_CHECKOUT_BODY_BYTES = 32 * 1024;
const MAX_AI_CHECKOUT_LINES = 30;

const requestSchema = z.object({
  items: z.array(z.object({
    productId: z.unknown(),
    variantId: z.unknown().optional(),
    aiConversationId: z.unknown().optional(),
    aiAttributionSource: z.unknown().optional(),
  }).strict()).max(MAX_AI_CHECKOUT_LINES),
}).strict();

function accepted(setCookie?: string) {
  const response = NextResponse.json({ ok: true }, {
    status: 202,
    headers: { "Cache-Control": "no-store" },
  });
  if (setCookie) response.headers.set("Set-Cookie", setCookie);
  return response;
}

export async function POST(request: NextRequest) {
  try {
    const parsed = await parseBoundedJsonRequest(request, requestSchema, {
      maxBytes: MAX_AI_CHECKOUT_BODY_BYTES,
      arrayLimits: [{ path: ["items"], maxItems: MAX_AI_CHECKOUT_LINES }],
    });
    if (!parsed.ok) return accepted();
    const limiterKey = hashClientAddress(getClientIp(request));
    if (!(await rateLimit(`ai:checkout-start:${limiterKey}`, LIMITS.aiAction.limit, LIMITS.aiAction.windowMs))) {
      return accepted();
    }
    const lines = parsed.data.items.map((item) => ({
      productId: item.productId,
      variantId: item.variantId,
      aiConversationId: item.aiConversationId,
      aiAttributionSource: item.aiAttributionSource,
    }));
    const resolved = await resolveAiCartAttribution(request, lines);
    if (resolved.attributions.length) {
      after(() => recordAiCheckoutStarted(resolved).catch(() => 0));
    }
    return accepted(resolved.setCookie);
  } catch {
    // This endpoint is observational. It deliberately reveals no ownership or
    // storage failure and never becomes part of the checkout control flow.
    return accepted();
  }
}
