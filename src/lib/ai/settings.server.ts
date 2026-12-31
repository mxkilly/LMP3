import "server-only";
import { prisma } from "@/lib/prisma";
import { normalizeWhatsAppNumber } from "@/lib/phone";
import { settingBoolean } from "@/lib/publicSettings";
import { getPublicSettings } from "@/lib/siteSettings.server";
import {
  AI_SETTING_KEYS,
  aiInputToEntries,
  aiSettingsInputSchema,
  aiSettingsToInput,
  computeAiAvailability,
  mergeAiSettings,
  type AiSettings,
  type AiSettingsInput,
} from "@/lib/ai/config";

export const DEFAULT_OPENAI_ASSISTANT_MODEL = "gpt-5.6-terra";
export const DEFAULT_OPENAI_ASSISTANT_FAST_MODEL = "gpt-5.6-luna";
export const DEFAULT_GEMINI_ASSISTANT_MODEL = "gemini-3.1-flash-lite";

export function getOpenAiModel(): string {
  return process.env.OPENAI_ASSISTANT_MODEL?.trim() || DEFAULT_OPENAI_ASSISTANT_MODEL;
}

export function getOpenAiFastModel(): string {
  return process.env.OPENAI_ASSISTANT_FAST_MODEL?.trim() || DEFAULT_OPENAI_ASSISTANT_FAST_MODEL;
}

export function isOpenAiConfigured(environment: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(environment.OPENAI_API_KEY?.trim());
}

export function getGeminiModel(): string {
  return process.env.GEMINI_ASSISTANT_MODEL?.trim() || DEFAULT_GEMINI_ASSISTANT_MODEL;
}

export function isGeminiConfigured(environment: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(environment.GEMINI_API_KEY?.trim());
}

export function isSelectedAiProviderConfigured(provider: AiSettingsInput["chatProvider"], environment: NodeJS.ProcessEnv = process.env): boolean {
  return provider === "GEMINI" ? isGeminiConfigured(environment) : isOpenAiConfigured(environment);
}

export function getSelectedAiModel(provider: AiSettingsInput["chatProvider"]): string {
  return provider === "GEMINI" ? getGeminiModel() : getOpenAiModel();
}

export function isAiHandoffRetryWorkerConfigured(environment: NodeJS.ProcessEnv = process.env): boolean {
  return environment.AI_HANDOFF_WHATSAPP_RETRY_WORKER_ENABLED?.trim().toLowerCase() === "true";
}

export async function getAiSettings(): Promise<AiSettings> {
  try {
    const rows = await prisma.siteSetting.findMany({ where: { key: { in: AI_SETTING_KEYS } } });
    return mergeAiSettings(Object.fromEntries(rows.map((row) => [row.key, row.value])));
  } catch {
    return mergeAiSettings();
  }
}

export async function getAiRuntimeSettings(now = new Date()) {
  const raw = await getAiSettings();
  const input = aiSettingsToInput(raw);
  return { raw, input, ...computeAiAvailability(input, now) };
}

export async function getAiPublicConfig(now = new Date()) {
  const [{ input, aiAvailable, humanOnline }, publicSettings] = await Promise.all([
    getAiRuntimeSettings(now),
    getPublicSettings(),
  ]);
  const contactEmail = publicSettings.contact_email.trim();
  const supportEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail) ? contactEmail : null;
  const supportPhone = normalizeWhatsAppNumber(publicSettings.contact_phone);
  const supportWhatsApp = settingBoolean(publicSettings.support_whatsapp_enabled, true)
    ? normalizeWhatsAppNumber(publicSettings.contact_whatsapp || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "")
    : null;
  const starters = [
    ...(input.capabilities.includes("styling") ? [
      "Help me find a wedding outfit",
      "Build an outfit under GH₵500",
      "What should I sew for a wedding?",
    ] : input.capabilities.includes("catalog") ? ["Help me find an in-stock product"] : []),
    ...(input.capabilities.includes("image_search") ? ["Find something similar to a photo"] : []),
    ...(input.capabilities.includes("order_support") ? ["Track my order"] : []),
    ...(input.capabilities.includes("policies") ? ["What is LAMPSI's delivery policy?"] : []),
    ...(input.capabilities.includes("human_handoff") ? ["I need help from the LAMPSI team"] : []),
  ].slice(0, 5);
  return {
    enabled: input.enabled,
    available: aiAvailable && isSelectedAiProviderConfigured(input.chatProvider),
    assistantName: input.assistantName,
    welcomeMessage: input.welcomeMessage,
    offlineMessage: input.offlineMessage,
    humanOnline,
    humanMode: input.humanMode,
    capabilities: input.capabilities,
    retentionDays: input.retentionDays,
    disclosure: `${input.assistantName} is LAMPSI’s AI Style Assistant. Product, policy and order answers are checked against LAMPSI systems, but a team member can take over when needed.`,
    imageDisclosure: `Styling images are processed transiently and are not saved by LAMPSI. Customer-visible chat text has a ${input.retentionDays}-day retention target with daily cleanup; unresolved human handoffs are retained until staff resolve them.`,
    starters: starters.length ? starters : ["How can LAMPSI help me today?"],
    support: {
      email: supportEmail,
      phone: supportPhone,
      whatsapp: supportWhatsApp,
      hours: publicSettings.contact_hours.trim().slice(0, 160) || null,
      contactPageUrl: "/contact",
    },
  };
}

export type AiSettingsValidationResult =
  | { ok: true; input: AiSettingsInput; entries: ReadonlyArray<readonly [string, string]> }
  | { ok: false; status: 400 | 409; error: string; fieldErrors?: Record<string, string> };

export function validateAiSettingsUpdate(payload: unknown, environment: NodeJS.ProcessEnv = process.env): AiSettingsValidationResult {
  const parsed = aiSettingsInputSchema.safeParse(payload);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const field = typeof issue.path[0] === "string" ? issue.path[0] : "_form";
      fieldErrors[field] = issue.message;
    }
    return { ok: false, status: 400, error: "Please correct the highlighted AI settings.", fieldErrors };
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: parsed.data.timezone }).format(new Date());
  } catch {
    return { ok: false, status: 400, error: "Enter a valid IANA business timezone.", fieldErrors: { timezone: "Use a timezone such as Africa/Accra." } };
  }

  if (parsed.data.enabled && !isSelectedAiProviderConfigured(parsed.data.chatProvider, environment)) {
    const key = parsed.data.chatProvider === "GEMINI" ? "GEMINI_API_KEY" : "OPENAI_API_KEY";
    return { ok: false, status: 409, error: `Configure ${key} before enabling the AI Assistant.`, fieldErrors: { chatProvider: `The server-side ${parsed.data.chatProvider} key is not configured.` } };
  }

  if (parsed.data.enabled && (environment.CRON_SECRET?.trim().length ?? 0) < 32) {
    return { ok: false, status: 409, error: "Configure a CRON_SECRET of at least 32 characters before enabling the AI Assistant.", fieldErrors: { enabled: "Scheduled conversation-retention cleanup is not secured." } };
  }

  if (parsed.data.handoffWhatsAppRecipient && !normalizeWhatsAppNumber(parsed.data.handoffWhatsAppRecipient)) {
    return { ok: false, status: 400, error: "Enter a valid Admin WhatsApp recipient.", fieldErrors: { handoffWhatsAppRecipient: "Include country code and 10–15 digits." } };
  }

  if (parsed.data.handoffWhatsAppEnabled) {
    const missing = ["WHATSAPP_ACCESS_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_AI_HANDOFF_TEMPLATE_NAME"]
      .filter((key) => !environment[key]?.trim());
    const recipientReady = Boolean(normalizeWhatsAppNumber(parsed.data.handoffWhatsAppRecipient));
    const retryWorkerReady = isAiHandoffRetryWorkerConfigured(environment);
    if (missing.length || !recipientReady || !retryWorkerReady) {
      return {
        ok: false,
        status: 409,
        error: missing.length
          ? `Configure ${missing.join(", ")} before enabling AI handoff alerts.`
          : !recipientReady
            ? "Add a valid Admin WhatsApp recipient before enabling handoff alerts."
            : "Configure the dedicated AI handoff retry worker before enabling WhatsApp alerts.",
        fieldErrors: { handoffWhatsAppEnabled: "WhatsApp handoff delivery is not ready." },
      };
    }
  }

  return { ok: true, input: parsed.data, entries: aiInputToEntries(parsed.data) };
}

export async function saveAiSettings(entries: ReadonlyArray<readonly [string, string]>): Promise<void> {
  await prisma.$transaction(entries.map(([key, value]) => (
    prisma.siteSetting.upsert({ where: { key }, update: { value }, create: { key, value } })
  )));
}
