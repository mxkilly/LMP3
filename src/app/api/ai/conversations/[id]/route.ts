import { NextRequest, NextResponse } from "next/server";
import { AiConversationAccessError, closeAiConversation, getCustomerAiConversation } from "@/lib/ai/conversations";
import { getAiRuntimeSettings } from "@/lib/ai/settings.server";
import { resolveAiPrincipal } from "@/lib/ai/security";
import { LIMITS, rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

function responseWithGuestCookie(body: unknown, status: number, setCookie?: string) {
  const response = NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
  if (setCookie) response.headers.set("Set-Cookie", setCookie);
  return response;
}

async function context(request: NextRequest, routeContext: RouteContext) {
  const settings = await getAiRuntimeSettings();
  if (!settings.input.enabled) return null;
  const principal = await resolveAiPrincipal(request);
  const allowed = await rateLimit(`ai:action:${principal.principalHash}`, LIMITS.aiAction.limit, LIMITS.aiAction.windowMs);
  if (!allowed) return { principal, id: "", limited: true } as const;
  return { principal, id: (await routeContext.params).id, limited: false } as const;
}

export async function GET(request: NextRequest, routeContext: RouteContext) {
  const resolved = await context(request, routeContext);
  if (!resolved) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const cookie = resolved.principal.kind === "guest" ? resolved.principal.setCookie : undefined;
  if (resolved.limited) return responseWithGuestCookie({ error: "Too many requests." }, 429, cookie);
  try {
    return responseWithGuestCookie(await getCustomerAiConversation(resolved.id, resolved.principal), 200, cookie);
  } catch (error) {
    if (error instanceof AiConversationAccessError) return responseWithGuestCookie({ error: "Conversation not found." }, 404, cookie);
    throw error;
  }
}

export async function DELETE(request: NextRequest, routeContext: RouteContext) {
  const resolved = await context(request, routeContext);
  if (!resolved) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const cookie = resolved.principal.kind === "guest" ? resolved.principal.setCookie : undefined;
  if (resolved.limited) return responseWithGuestCookie({ error: "Too many requests." }, 429, cookie);
  try {
    await closeAiConversation(resolved.id, resolved.principal);
    return responseWithGuestCookie({ ok: true }, 200, cookie);
  } catch (error) {
    if (error instanceof AiConversationAccessError) return responseWithGuestCookie({ error: "Conversation not found." }, 404, cookie);
    throw error;
  }
}

