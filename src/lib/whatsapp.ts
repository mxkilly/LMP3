import { escapeHtml } from "@/lib/html";
import { prisma } from "@/lib/prisma";
import { normalizeWhatsAppNumber } from "@/lib/phone";
import {
  EVENT_LABELS,
  EVENT_TEMPLATE_VARIABLES,
  ORDER_WHATSAPP_EVENTS,
  buildWhatsAppTemplatePayload,
  getWhatsAppConfig,
  isWhatsAppConfigured,
  orderWhatsAppEventsForTransition,
  templateNameForOrderEvent,
  type OrderWhatsAppEvent,
  type WhatsAppTemplateParameter,
} from "@/lib/whatsappProtocol";
export { normalizeGhanaWhatsAppNumber, normalizeWhatsAppNumber } from "@/lib/phone";
export { buildWhatsAppTemplatePayload, getWhatsAppConfig, isWhatsAppConfigured, orderWhatsAppEventsForTransition, templateNameForOrderEvent } from "@/lib/whatsappProtocol";
export type { OrderWhatsAppEvent } from "@/lib/whatsappProtocol";
type TemplateParameter = WhatsAppTemplateParameter;
type ProviderResult = { ok: true; messageId: string | null } | { ok: false; code: string; message: string };

export function isWhatsAppOptInConfigured(): boolean {
  return isWhatsAppConfigured() && Boolean(process.env.WHATSAPP_OPT_IN_TEMPLATE_NAME?.trim());
}

export function isWhatsAppOrderStatusConfigured(): boolean {
  return isWhatsAppConfigured() && ORDER_WHATSAPP_EVENTS.some((event) => Boolean(templateNameForOrderEvent(event)));
}

export function isWhatsAppDropConfigured(): boolean {
  return isWhatsAppConfigured() && Boolean(process.env.WHATSAPP_DROP_TEMPLATE_NAME?.trim());
}

function safeProviderError(payload: unknown, status: number): { code: string; message: string } {
  const error = (payload as { error?: { code?: number | string; type?: string; message?: string } } | null)?.error;
  return {
    code: String(error?.code || status || "PROVIDER_ERROR").slice(0, 80),
    message: String(error?.type || error?.message || "Provider rejected the message").replace(/[\r\n]+/g, " ").slice(0, 240),
  };
}

export async function sendWhatsAppTemplate(input: {
  to: string;
  templateName: string;
  parameters?: TemplateParameter[];
}, options?: { fetchImpl?: typeof fetch; environment?: NodeJS.ProcessEnv }): Promise<ProviderResult> {
  const environment = options?.environment ?? process.env;
  const config = getWhatsAppConfig(environment);
  if (!config.accessToken || !config.phoneNumberId || !input.templateName) return { ok: false, code: "NOT_CONFIGURED", message: "WhatsApp is not configured" };
  const to = normalizeWhatsAppNumber(input.to);
  if (!to) return { ok: false, code: "INVALID_RECIPIENT", message: "Recipient phone number is invalid" };

  try {
    const response = await (options?.fetchImpl ?? fetch)(`https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(buildWhatsAppTemplatePayload({ to, templateName: input.templateName, language: config.language, parameters: input.parameters })),
    });
    const payload = await response.json().catch(() => null) as { messages?: Array<{ id?: string }> } | null;
    if (!response.ok) {
      const safeError = safeProviderError(payload, response.status);
      console.error(`[whatsapp] template send rejected (${safeError.code})`);
      return { ok: false, ...safeError };
    }
    return { ok: true, messageId: payload?.messages?.[0]?.id?.slice(0, 255) || null };
  } catch (error) {
    console.error("[whatsapp] template send unavailable");
    return { ok: false, code: "NETWORK_ERROR", message: error instanceof Error ? error.name.slice(0, 80) : "Network error" };
  }
}

type OrderForWhatsApp = {
  id: string;
  orderNumber: string;
  name: string;
  phone: string;
  status: string;
  trackingNumber?: string | null;
  whatsappUpdatesOptIn?: boolean;
};

function orderTemplateParameters(order: OrderForWhatsApp, event: OrderWhatsAppEvent): TemplateParameter[] {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3007").replace(/\/$/, "");
  const trackingUrl = `${siteUrl}/track/${encodeURIComponent(order.orderNumber)}`;
  const dedicated = Boolean(process.env[EVENT_TEMPLATE_VARIABLES[event]]?.trim());
  return dedicated
    ? [
        { type: "text", text: order.name.slice(0, 100) },
        { type: "text", text: order.orderNumber.slice(0, 100) },
        { type: "text", text: (order.trackingNumber || trackingUrl).slice(0, 300) },
      ]
    : [
        { type: "text", text: order.orderNumber.slice(0, 100) },
        { type: "text", text: EVENT_LABELS[event].slice(0, 100) },
        { type: "text", text: (order.trackingNumber || trackingUrl).slice(0, 300) },
      ];
}

export async function dispatchOrderWhatsAppEvent(order: OrderForWhatsApp, event: OrderWhatsAppEvent) {
  if (!order.whatsappUpdatesOptIn) return { status: "SKIPPED_OPT_OUT" as const };
  const recipient = normalizeWhatsAppNumber(order.phone);
  if (!recipient) return { status: "SKIPPED_INVALID_PHONE" as const };
  const templateName = templateNameForOrderEvent(event);
  if (!isWhatsAppConfigured() || !templateName) return { status: "SKIPPED_NOT_CONFIGURED" as const };

  const dedupeKey = `order:${order.id}:${event}`;
  const dispatch = await prisma.whatsAppDispatch.upsert({
    where: { dedupeKey },
    update: {},
    create: { orderId: order.id, event, dedupeKey, recipient, templateName },
  });
  if (dispatch.status === "SENT") return { status: "DUPLICATE" as const };

  const staleBefore = new Date(Date.now() - 10 * 60 * 1000);
  const claimed = await prisma.whatsAppDispatch.updateMany({
    where: {
      id: dispatch.id,
      status: { not: "SENT" },
      OR: [{ processingAt: null }, { processingAt: { lt: staleBefore } }],
      AND: [{ OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: new Date() } }] }],
    },
    data: {
      status: "PROCESSING",
      recipient,
      templateName,
      processingAt: new Date(),
      attempts: { increment: 1 },
      errorCode: null,
      errorMessage: null,
    },
  });
  if (claimed.count !== 1) return { status: "DUPLICATE" as const };

  const result = await sendWhatsAppTemplate({ to: recipient, templateName, parameters: orderTemplateParameters(order, event) });
  if (result.ok) {
    await prisma.whatsAppDispatch.update({ where: { id: dispatch.id }, data: { status: "SENT", providerMessageId: result.messageId, sentAt: new Date(), processingAt: null, nextRetryAt: null } });
    return { status: "SENT" as const, messageId: result.messageId };
  }

  const nextRetryAt = new Date(Date.now() + Math.min(60, 2 ** Math.min(dispatch.attempts + 1, 6)) * 60 * 1000);
  await prisma.whatsAppDispatch.update({ where: { id: dispatch.id }, data: { status: "FAILED", errorCode: result.code, errorMessage: result.message, processingAt: null, nextRetryAt } });
  return { status: "FAILED" as const, code: result.code };
}

/** Compatibility wrapper for existing order paths; duplicate-safe dispatch requires an order id. */
export async function sendOrderWhatsAppUpdate(order: OrderForWhatsApp): Promise<boolean> {
  const event = orderWhatsAppEventsForTransition({ previousStatus: null, nextStatus: order.status, previousPaymentStatus: null, nextPaymentStatus: "" })[0];
  if (!event) return false;
  return (await dispatchOrderWhatsAppEvent(order, event)).status === "SENT";
}

export async function sendWhatsAppOptInConfirmation(phone: string): Promise<boolean> {
  return (await sendWhatsAppTemplate({ to: phone, templateName: process.env.WHATSAPP_OPT_IN_TEMPLATE_NAME?.trim() || "" })).ok;
}

export async function sendWhatsAppDropAlert(input: { phone: string; headline: string; url: string }): Promise<boolean> {
  return (await sendWhatsAppTemplate({
    to: input.phone,
    templateName: process.env.WHATSAPP_DROP_TEMPLATE_NAME?.trim() || "",
    parameters: [{ type: "text", text: input.headline.slice(0, 150) }, { type: "text", text: input.url.slice(0, 300) }],
  })).ok;
}

export async function getWhatsAppTemplateReadiness() {
  const config = getWhatsAppConfig();
  const configuredTemplates = [
    process.env.WHATSAPP_OPT_IN_TEMPLATE_NAME,
    process.env.WHATSAPP_DROP_TEMPLATE_NAME,
    process.env.WHATSAPP_ORDER_STATUS_TEMPLATE_NAME,
    process.env.WHATSAPP_AI_HANDOFF_TEMPLATE_NAME,
    ...ORDER_WHATSAPP_EVENTS.map((event) => process.env[EVENT_TEMPLATE_VARIABLES[event]]),
  ].map((value) => value?.trim()).filter((value): value is string => Boolean(value));
  const names = [...new Set(configuredTemplates)];
  if (!isWhatsAppConfigured()) return { credentialsConfigured: false, approvalCheck: "NOT_CONFIGURED", templates: names.map((name) => ({ name, status: "UNVERIFIED" })) };
  if (!config.businessAccountId) return { credentialsConfigured: true, approvalCheck: "UNAVAILABLE", templates: names.map((name) => ({ name, status: "UNVERIFIED" })) };

  try {
    const response = await fetch(`https://graph.facebook.com/${config.apiVersion}/${config.businessAccountId}/message_templates?fields=name,status,language&limit=250`, {
      headers: { Authorization: `Bearer ${config.accessToken}` },
      next: { revalidate: 300 },
    });
    if (!response.ok) return { credentialsConfigured: true, approvalCheck: "FAILED", templates: names.map((name) => ({ name, status: "UNVERIFIED" })) };
    const payload = await response.json().catch(() => null) as { data?: Array<{ name?: string; status?: string; language?: string }> } | null;
    const byName = new Map((payload?.data ?? []).map((template) => [template.name, template]));
    return {
      credentialsConfigured: true,
      approvalCheck: "VERIFIED",
      templates: names.map((name) => ({ name, status: byName.get(name)?.status || "NOT_FOUND", language: byName.get(name)?.language })),
    };
  } catch {
    return { credentialsConfigured: true, approvalCheck: "FAILED", templates: names.map((name) => ({ name, status: "UNVERIFIED" })) };
  }
}

export function safeWhatsAppPreview(value: string): string {
  return escapeHtml(value).slice(0, 300);
}
