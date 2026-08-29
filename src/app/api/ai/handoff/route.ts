import { after, NextRequest, NextResponse } from "next/server";
import { AiConversationAccessError, requireAiConversation } from "@/lib/ai/conversations";
import { aiHandoffInputSchema, createAiHandoff, dispatchAiHandoffWhatsApp, enrichAiHandoffSummary } from "@/lib/ai/handoffs";
import { getAiRuntimeSettings } from "@/lib/ai/settings.server";
import { hashClientAddress, resolveAiPrincipal } from "@/lib/ai/security";
import { getClientIp, LIMITS, rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";

function withCookie(response: NextResponse, setCookie?: string) {
  if (setCookie) response.headers.set("Set-Cookie", setCookie);
  return response;
}

export async function POST(request: NextRequest) {
  const runtimeSettings = await getAiRuntimeSettings();
  if (!runtimeSettings.input.enabled || !runtimeSettings.input.capabilities.includes("human_handoff")) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const conversationId = typeof body?.conversationId === "string" ? body.conversationId.trim() : "";
  const parsed = aiHandoffInputSchema.safeParse(body ? {
    reason: body.reason,
    topic: body.topic,
    contactName: body.contactName,
    contactEmail: body.contactEmail,
    contactPhone: body.contactPhone,
  } : null);
  if (!conversationId || conversationId.length > 100 || !parsed.success) {
    return NextResponse.json({ error: "Add a brief reason and valid contact details." }, { status: 400 });
  }

  const principal = await resolveAiPrincipal(request);
  const [principalAllowed, ipAllowed] = await Promise.all([
    rateLimit(`ai:handoff:${principal.principalHash}`, LIMITS.aiHandoff.limit, LIMITS.aiHandoff.windowMs),
    rateLimit(`ai:handoff-ip:${hashClientAddress(getClientIp(request))}`, LIMITS.aiHandoff.limit * 2, LIMITS.aiHandoff.windowMs),
  ]);
  const cookie = principal.kind === "guest" ? principal.setCookie : undefined;
  if (!principalAllowed || !ipAllowed) {
    return withCookie(NextResponse.json({ error: "Too many support requests. Please wait before trying again." }, { status: 429 }), cookie);
  }

  try {
    await requireAiConversation(conversationId, principal);
    const { handoff, created } = await createAiHandoff(conversationId, parsed.data);
    after(async () => {
      if (created) await enrichAiHandoffSummary(handoff.id).catch(() => undefined);
      await dispatchAiHandoffWhatsApp(handoff.id).catch(() => undefined);
    });
    return withCookie(NextResponse.json({ id: handoff.id, status: handoff.status, created }), cookie);
  } catch (error) {
    if (error instanceof AiConversationAccessError) {
      return withCookie(NextResponse.json({ error: "Conversation not found." }, { status: 404 }), cookie);
    }
    throw error;
  }
}
