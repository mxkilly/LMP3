import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedAiCron } from "@/lib/ai/cronAuth";
import { cleanupExpiredAiConversations } from "@/lib/ai/conversations";
import { getAiRuntimeSettings } from "@/lib/ai/settings.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isAuthorizedAiCron(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const settings = await getAiRuntimeSettings();
  const result = await cleanupExpiredAiConversations(settings.input.retentionDays, { force: true });
  return NextResponse.json({ ok: true, deleted: result.deleted }, { headers: { "Cache-Control": "no-store" } });
}
