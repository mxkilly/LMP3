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
  getGeminiModel,
  isAiHandoffRetryWorkerConfigured,
  isOpenAiConfigured,
  isGeminiConfigured,
  saveAiSettings,
  validateAiSettingsUpdate,
} from "@/lib/ai/settings.server";
import { AI_CAPABILITIES, aiSettingsInputSchema, aiSettingsToInput } from "@/lib/ai/config";
import { parseBoundedJsonRequest } from "@/lib/boundedJson";

export const dynamic = "force-dynamic";

const MAX_AI_SETTINGS_BODY_BYTES = 32 * 1024;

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
      openai: { model: getOpenAiModel(), configured: isOpenAiConfigured() },
      gemini: { model: getGeminiModel(), configured: isGeminiConfigured() },
    },
    backgroundRemoval: {
      selected: process.env.BACKGROUND_REMOVAL_PROVIDER === "fal" ? "fal" : "removebg",
      falConfigured: Boolean(process.env.FAL_KEY?.trim()),
      removeBgConfigured: Boolean(process.env.REMOVE_BG_API_KEY?.trim()),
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

  const parsedRequest = await parseBoundedJsonRequest(request, aiSettingsInputSchema, {
    maxBytes: MAX_AI_SETTINGS_BODY_BYTES,
    arrayLimits: [
      { path: ["scheduleDays"], maxItems: 7 },
      { path: ["capabilities"], maxItems: AI_CAPABILITIES.length },
    ],
  });
  if (!parsedRequest.ok) {
    if (parsedRequest.kind === "TOO_LARGE") {
      return NextResponse.json({ error: "AI settings data is too large." }, { status: 413 });
    }
    if (parsedRequest.kind === "INVALID_INPUT") {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsedRequest.error.issues) {
        const field = typeof issue.path[0] === "string" ? issue.path[0] : "_form";
        fieldErrors[field] = issue.message;
      }
      return NextResponse.json(
        { error: "Please correct the highlighted AI settings.", fieldErrors },
        { status: 400 },
      );
    }
    return NextResponse.json({ error: "Please correct the highlighted AI settings." }, { status: 400 });
  }

  const result = validateAiSettingsUpdate(parsedRequest.data);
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
