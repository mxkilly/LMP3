import { z } from "zod";

export const AI_CAPABILITIES = [
  "styling",
  "catalog",
  "image_search",
  "order_support",
  "policies",
  "human_handoff",
] as const;

export type AiCapability = (typeof AI_CAPABILITIES)[number];
export type AiHumanMode = "ALWAYS_AI" | "WHEN_HUMAN_OFFLINE" | "SCHEDULED";
export type AiHumanStatus = "ONLINE" | "OFFLINE";
export type AiChatProvider = "OPENAI" | "GEMINI";

export const DEFAULT_AI_OFFLINE_MESSAGE = "Our style assistant is temporarily unavailable. You can continue shopping or contact LAMPSI support.";
export const AI_OFFLINE_MESSAGE_MAX_LENGTH = 500;
const UNSAFE_OFFLINE_MESSAGE_TEXT = /[<>]|[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

function isValidAiOfflineMessage(value: string): boolean {
  return value.length >= 10
    && value.length <= AI_OFFLINE_MESSAGE_MAX_LENGTH
    && !UNSAFE_OFFLINE_MESSAGE_TEXT.test(value);
}

export function normalizeAiOfflineMessage(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_AI_OFFLINE_MESSAGE;
  const normalized = value.trim();
  return isValidAiOfflineMessage(normalized) ? normalized : DEFAULT_AI_OFFLINE_MESSAGE;
}

export const AI_SETTING_DEFAULTS = {
  ai_enabled: "false",
  ai_chat_provider: "OPENAI",
  ai_assistant_name: "Ava",
  ai_welcome_message: "Hi, I’m Ava, LAMPSI’s AI Style Assistant. Tell me what you’re shopping for or planning to sew, and I’ll help with custom ideas or live LAMPSI catalogue matches.",
  ai_offline_message: DEFAULT_AI_OFFLINE_MESSAGE,
  ai_personality: "Friendly, knowledgeable fashion stylist. Concise, helpful and confident without being pushy.",
  ai_human_mode: "ALWAYS_AI",
  ai_human_status: "OFFLINE",
  ai_schedule_days: "1,2,3,4,5,6",
  ai_schedule_start: "08:00",
  ai_schedule_end: "20:00",
  ai_timezone: "Africa/Accra",
  ai_recommendation_count: "4",
  ai_allowed_capabilities: AI_CAPABILITIES.join(","),
  ai_daily_request_limit: "500",
  ai_max_output_tokens: "1200",
  ai_retention_days: "90",
  ai_handoff_whatsapp_enabled: "false",
  ai_handoff_whatsapp_recipient: "",
} as const;

export type AiSettingKey = keyof typeof AI_SETTING_DEFAULTS;
export type AiSettings = Record<AiSettingKey, string>;
export const AI_SETTING_KEYS = Object.keys(AI_SETTING_DEFAULTS) as AiSettingKey[];

export const aiSettingsInputSchema = z.object({
  enabled: z.boolean(),
  chatProvider: z.enum(["OPENAI", "GEMINI"]),
  assistantName: z.string().trim().min(2).max(40),
  welcomeMessage: z.string().trim().min(10).max(500),
  offlineMessage: z.string()
    .trim()
    .min(10)
    .max(AI_OFFLINE_MESSAGE_MAX_LENGTH)
    .refine((value) => !UNSAFE_OFFLINE_MESSAGE_TEXT.test(value), "Use plain text without HTML, markup, or control characters."),
  personality: z.string().trim().min(10).max(800),
  humanMode: z.enum(["ALWAYS_AI", "WHEN_HUMAN_OFFLINE", "SCHEDULED"]),
  humanStatus: z.enum(["ONLINE", "OFFLINE"]),
  scheduleDays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  scheduleStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  scheduleEnd: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  timezone: z.string().trim().min(1).max(80),
  recommendationCount: z.number().int().min(1).max(8),
  capabilities: z.array(z.enum(AI_CAPABILITIES)).min(1).max(AI_CAPABILITIES.length),
  dailyRequestLimit: z.number().int().min(1).max(100_000),
  maxOutputTokens: z.number().int().min(256).max(4_000),
  retentionDays: z.number().int().min(7).max(365),
  handoffWhatsAppEnabled: z.boolean(),
  handoffWhatsAppRecipient: z.string().trim().max(30),
}).superRefine((value, context) => {
  if ((value.capabilities.includes("styling") || value.capabilities.includes("image_search")) && !value.capabilities.includes("catalog")) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["capabilities"],
      message: "Catalog access is required for styling and image search.",
    });
  }
});

export type AiSettingsInput = z.infer<typeof aiSettingsInputSchema>;

export function mergeAiSettings(values?: Partial<Record<AiSettingKey, string>> | null): AiSettings {
  return { ...AI_SETTING_DEFAULTS, ...(values ?? {}) };
}

function numberSetting(value: string, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
}

export function parseAiCapabilities(value: string): AiCapability[] {
  const requested = new Set(value.split(",").map((item) => item.trim()));
  return AI_CAPABILITIES.filter((capability) => requested.has(capability));
}

export function aiSettingsToInput(settings: AiSettings): AiSettingsInput {
  const days = [...new Set(settings.ai_schedule_days.split(",").map(Number).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))];
  const parsedCapabilities = parseAiCapabilities(settings.ai_allowed_capabilities);
  const capabilities = parsedCapabilities.length ? [...parsedCapabilities] : [...AI_CAPABILITIES];
  if ((capabilities.includes("styling") || capabilities.includes("image_search")) && !capabilities.includes("catalog")) capabilities.push("catalog");
  return {
    enabled: settings.ai_enabled === "true",
    chatProvider: settings.ai_chat_provider === "GEMINI" ? "GEMINI" : "OPENAI",
    assistantName: settings.ai_assistant_name,
    welcomeMessage: settings.ai_welcome_message,
    offlineMessage: normalizeAiOfflineMessage(settings.ai_offline_message),
    personality: settings.ai_personality,
    humanMode: (["ALWAYS_AI", "WHEN_HUMAN_OFFLINE", "SCHEDULED"].includes(settings.ai_human_mode)
      ? settings.ai_human_mode
      : "ALWAYS_AI") as AiHumanMode,
    humanStatus: settings.ai_human_status === "ONLINE" ? "ONLINE" : "OFFLINE",
    scheduleDays: days.length ? days : [1, 2, 3, 4, 5, 6],
    scheduleStart: /^([01]\d|2[0-3]):[0-5]\d$/.test(settings.ai_schedule_start) ? settings.ai_schedule_start : "08:00",
    scheduleEnd: /^([01]\d|2[0-3]):[0-5]\d$/.test(settings.ai_schedule_end) ? settings.ai_schedule_end : "20:00",
    timezone: settings.ai_timezone || "Africa/Accra",
    recommendationCount: numberSetting(settings.ai_recommendation_count, 4, 1, 8),
    capabilities,
    dailyRequestLimit: numberSetting(settings.ai_daily_request_limit, 500, 1, 100_000),
    maxOutputTokens: numberSetting(settings.ai_max_output_tokens, 1_200, 256, 4_000),
    retentionDays: numberSetting(settings.ai_retention_days, 90, 7, 365),
    handoffWhatsAppEnabled: settings.ai_handoff_whatsapp_enabled === "true",
    handoffWhatsAppRecipient: settings.ai_handoff_whatsapp_recipient,
  };
}

export function aiInputToEntries(input: AiSettingsInput): ReadonlyArray<readonly [AiSettingKey, string]> {
  return [
    ["ai_enabled", String(input.enabled)],
    ["ai_chat_provider", input.chatProvider],
    ["ai_assistant_name", input.assistantName],
    ["ai_welcome_message", input.welcomeMessage],
    ["ai_offline_message", input.offlineMessage],
    ["ai_personality", input.personality],
    ["ai_human_mode", input.humanMode],
    ["ai_human_status", input.humanStatus],
    ["ai_schedule_days", [...new Set(input.scheduleDays)].sort((a, b) => a - b).join(",")],
    ["ai_schedule_start", input.scheduleStart],
    ["ai_schedule_end", input.scheduleEnd],
    ["ai_timezone", input.timezone],
    ["ai_recommendation_count", String(input.recommendationCount)],
    ["ai_allowed_capabilities", [...new Set(input.capabilities)].join(",")],
    ["ai_daily_request_limit", String(input.dailyRequestLimit)],
    ["ai_max_output_tokens", String(input.maxOutputTokens)],
    ["ai_retention_days", String(input.retentionDays)],
    ["ai_handoff_whatsapp_enabled", String(input.handoffWhatsAppEnabled)],
    ["ai_handoff_whatsapp_recipient", input.handoffWhatsAppRecipient.replace(/\D/g, "")],
  ];
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function zonedDayAndMinute(now: Date, timezone: string): { day: number; minute: number } | null {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const day = WEEKDAY_INDEX[values.weekday];
    const hour = Number(values.hour);
    const minute = Number(values.minute);
    return Number.isInteger(day) && Number.isFinite(hour) && Number.isFinite(minute)
      ? { day, minute: hour * 60 + minute }
      : null;
  } catch {
    return null;
  }
}

function timeToMinute(value: string): number {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

export function computeAiAvailability(settings: AiSettingsInput, now = new Date()) {
  let humanOnline = settings.humanStatus === "ONLINE";
  if (settings.humanMode === "SCHEDULED") {
    const local = zonedDayAndMinute(now, settings.timezone);
    if (!local) humanOnline = true;
    else {
      const start = timeToMinute(settings.scheduleStart);
      const end = timeToMinute(settings.scheduleEnd);
      if (start <= end) {
        humanOnline = settings.scheduleDays.includes(local.day) && local.minute >= start && local.minute < end;
      } else {
        const scheduledDay = local.minute >= start ? local.day : (local.day + 6) % 7;
        humanOnline = settings.scheduleDays.includes(scheduledDay) && (local.minute >= start || local.minute < end);
      }
    }
  }

  const aiAvailable = settings.enabled && (
    settings.humanMode === "ALWAYS_AI" ||
    (settings.humanMode === "WHEN_HUMAN_OFFLINE" && !humanOnline) ||
    (settings.humanMode === "SCHEDULED" && !humanOnline)
  );

  return { aiAvailable, humanOnline };
}
