import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkCatalogInventory, getCatalogProduct } from "@/lib/ai/catalog";
import { AiConversationAccessError, requireAiConversation, wasProductPresentedInAiConversation } from "@/lib/ai/conversations";
import { getAiRuntimeSettings } from "@/lib/ai/settings.server";
import { resolveAiPrincipal } from "@/lib/ai/security";
import { recordAiConversion } from "@/lib/ai/usage";
import { LIMITS, rateLimit } from "@/lib/rateLimit";
import { orderSize } from "@/lib/productVariants";

export const runtime = "nodejs";

const requestSchema = z.object({
  conversationId: z.string().trim().min(8).max(100),
  productId: z.string().cuid(),
  variantId: z.string().cuid(),
  size: z.string().max(100).optional(),
  quantity: z.number().int().min(1).max(10).default(1),
}).strict();

export async function POST(request: NextRequest) {
  const settings = await getAiRuntimeSettings();
  if (!settings.input.enabled || !settings.input.capabilities.includes("catalog")) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid product option." }, { status: 400 });
  const principal = await resolveAiPrincipal(request);
  const cookie = principal.kind === "guest" ? principal.setCookie : undefined;
  const allowed = await rateLimit(`ai:cart:${principal.principalHash}`, LIMITS.aiAction.limit, LIMITS.aiAction.windowMs);
  if (!allowed) return NextResponse.json({ error: "Too many requests. Please wait." }, { status: 429 });

  try {
    await requireAiConversation(parsed.data.conversationId, principal);
    if (!(await wasProductPresentedInAiConversation(parsed.data.conversationId, parsed.data.productId))) {
      return NextResponse.json({ error: "That product is not part of this assistant recommendation." }, { status: 404 });
    }
    const [product, inventory] = await Promise.all([
      getCatalogProduct(parsed.data.productId),
      checkCatalogInventory({
        productId: parsed.data.productId,
        variantId: parsed.data.variantId,
        quantity: parsed.data.quantity,
      }),
    ]);
    if (!product || inventory.status !== "available" || !inventory.variant || inventory.variant.id !== parsed.data.variantId) {
      return NextResponse.json({ error: "That exact option is no longer available. Choose another size or color." }, { status: 409 });
    }

    const variant = inventory.variant;
    const size = orderSize(variant.size ?? null, parsed.data.size);
    if (size === undefined) return NextResponse.json({ error: "Choose a listed size." }, { status: 409 });
    const item = {
      productId: product.id,
      variantId: variant.id,
      quantity: parsed.data.quantity,
      ...(size ? { size } : {}),
      ...(variant.color ? { color: variant.color } : {}),
      name: product.name,
      slug: product.slug,
      imageUrl: product.images[0]?.url,
      unitPrice: variant.unitPrice,
    };
    const attributionRecorded = await recordAiConversion({
      conversationId: parsed.data.conversationId,
      principalHash: principal.principalHash,
      productId: product.id,
      eventType: "ADD_TO_BAG",
    });
    const response = NextResponse.json({
      item: {
        ...item,
        ...(attributionRecorded
          ? {
              aiConversationId: parsed.data.conversationId,
              aiAttributionSource: "AI_DIRECT_ADD" as const,
            }
          : {}),
      },
    });
    if (cookie) response.headers.set("Set-Cookie", cookie);
    return response;
  } catch (error) {
    if (error instanceof AiConversationAccessError) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    throw error;
  }
}
