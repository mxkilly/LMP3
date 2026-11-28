import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedAiCron } from "@/lib/ai/cronAuth";
import { cleanupExpiredAiConversations } from "@/lib/ai/conversations";
import { getAiRuntimeSettings } from "@/lib/ai/settings.server";
import { cleanupExpiredProductInteractions } from "@/lib/productDiscovery.server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isAuthorizedAiCron(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const settings = await getAiRuntimeSettings();
  const [conversations, productInteractions] = await Promise.all([
    cleanupExpiredAiConversations(settings.input.retentionDays, { force: true }),
    cleanupExpiredProductInteractions(prisma.productInteraction),
  ]);
  return NextResponse.json({
    ok: true,
    deleted: conversations.deleted,
    deletedProductInteractions: productInteractions.deleted,
  }, { headers: { "Cache-Control": "no-store" } });
}
