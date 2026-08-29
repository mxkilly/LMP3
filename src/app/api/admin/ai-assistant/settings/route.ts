import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { isWhatsAppConfigured } from "@/lib/whatsappProtocol";
import {
  getAiSettings,
  getOpenAiModel,
  isAiHandoffRetryWorkerConfigured,
  isOpenAiConfigured,
  saveAiSettings,
  validateAiSettingsUpdate,
} from "@/lib/ai/settings.server";
import { aiSettingsToInput } from "@/lib/ai/config";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const settings = aiSettingsToInput(await getAiSettings());
  return NextResponse.json({
    settings,
    provider: {
      model: getOpenAiModel(),
      configured: isOpenAiConfigured(),
    },
    whatsapp: {
      configured: isWhatsAppConfigured(),
      handoffTemplateConfigured: Boolean(process.env.WHATSAPP_AI_HANDOFF_TEMPLATE_NAME?.trim()),
      retryWorkerConfigured: isAiHandoffRetryWorkerConfigured(),
    },
    retentionCleanupConfigured: (process.env.CRON_SECRET?.trim().length ?? 0) >= 32,
    rateLimitBackend: process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
      ? "Upstash Redis"
      : "Per-instance memory fallback",
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const result = validateAiSettingsUpdate(await request.json().catch(() => null));
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}) },
      { status: result.status }
    );
  }

  await saveAiSettings(result.entries);
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true });
}
