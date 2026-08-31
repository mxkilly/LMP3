import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCatalogProduct } from "@/lib/ai/catalog";
import { AiConversationAccessError, requireAiConversation, wasProductPresentedInAiConversation } from "@/lib/ai/conversations";
import { getAiRuntimeSettings } from "@/lib/ai/settings.server";
import { resolveAiPrincipal } from "@/lib/ai/security";
import { recordAiConversion } from "@/lib/ai/usage";
import { LIMITS, rateLimit } from "@/lib/rateLimit";

const requestSchema = z.object({
  conversationId: z.string().trim().min(8).max(100),
  productId: z.string().cuid(),
  eventType: z.enum(["PRODUCT_CLICK", "ADD_TO_BAG"]),
}).strict();

export async function POST(request: NextRequest) {
  const settings = await getAiRuntimeSettings();
  if (!settings.input.enabled) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid event." }, { status: 400 });
  const principal = await resolveAiPrincipal(request);
  if (!(await rateLimit(`ai:event:${principal.principalHash}`, LIMITS.aiAction.limit, LIMITS.aiAction.windowMs))) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }
  try {
    await requireAiConversation(parsed.data.conversationId, principal);
    if (!(await wasProductPresentedInAiConversation(parsed.data.conversationId, parsed.data.productId))) {
      return NextResponse.json({ error: "Recommendation not found." }, { status: 404 });
    }
    if (!(await getCatalogProduct(parsed.data.productId))) return NextResponse.json({ error: "Product not found." }, { status: 404 });
    await recordAiConversion({ ...parsed.data, principalHash: principal.principalHash });
    const response = NextResponse.json({ ok: true });
    if (principal.kind === "guest" && principal.setCookie) response.headers.set("Set-Cookie", principal.setCookie);
    return response;
  } catch (error) {
    if (error instanceof AiConversationAccessError) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    throw error;
  }
}
