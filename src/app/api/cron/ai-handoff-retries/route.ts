import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedAiCron } from "@/lib/ai/cronAuth";
import { retryDueAiHandoffWhatsApp } from "@/lib/ai/handoffs";
import { isAiHandoffRetryWorkerConfigured } from "@/lib/ai/settings.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isAuthorizedAiCron(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  if (!isAiHandoffRetryWorkerConfigured()) {
    return NextResponse.json({ error: "AI handoff retry worker is disabled." }, { status: 503 });
  }
  const alertsAttempted = await retryDueAiHandoffWhatsApp();
  return NextResponse.json({ ok: true, alertsAttempted }, { headers: { "Cache-Control": "no-store" } });
}
