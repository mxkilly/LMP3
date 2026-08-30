import { after, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordAiCheckoutStarted, resolveAiCartAttribution } from "@/lib/ai/attribution.server";
import { hashClientAddress } from "@/lib/ai/security";
import { getClientIp, LIMITS, rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";

const requestSchema = z.object({
  items: z.array(z.object({
    productId: z.unknown(),
    variantId: z.unknown().optional(),
    aiConversationId: z.unknown().optional(),
    aiAttributionSource: z.unknown().optional(),
  }).strict()).max(30),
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
    const parsed = requestSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return accepted();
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
