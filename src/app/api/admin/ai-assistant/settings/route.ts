import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getWhatsAppTemplateReadiness } from "@/lib/whatsapp";
import {
  getAiHandoffWhatsAppReadiness,
  getWhatsAppEnvironmentReadiness,
} from "@/lib/whatsappProtocol";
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

  const [storedSettings, templateReadiness] = await Promise.all([
    getAiSettings(),
    getWhatsAppTemplateReadiness(),
  ]);
  const settings = aiSettingsToInput(storedSettings);
  const whatsappEnvironment = getWhatsAppEnvironmentReadiness();
  const templateApprovalStatus = whatsappEnvironment.aiHandoff.configuredName
    ? templateReadiness.templates.find((template) => template.name === whatsappEnvironment.aiHandoff.configuredName)?.status || "UNVERIFIED"
    : "NOT_CONFIGURED";
  const handoffReadiness = getAiHandoffWhatsAppReadiness({
    recipientConfigured: Boolean(settings.handoffWhatsAppRecipient),
    templateApprovalStatus,
  });
  return NextResponse.json({
    settings,
    provider: {
      model: getOpenAiModel(),
      configured: isOpenAiConfigured(),
    },
    whatsapp: {
      configured: whatsappEnvironment.senderCredentialsConfigured,
      handoffTemplateConfigured: whatsappEnvironment.aiHandoff.configured,
      templateApprovalStatus,
      handoffTemplateApproved: templateApprovalStatus === "APPROVED",
      retryWorkerConfigured: isAiHandoffRetryWorkerConfigured(),
      recipientConfigured: Boolean(settings.handoffWhatsAppRecipient),
      ready: handoffReadiness.ready,
      readinessIssues: handoffReadiness.issues,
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
