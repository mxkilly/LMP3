import { escapeHtml } from "@/lib/html";
import { normalizeGhanaWhatsAppNumber } from "@/lib/phone";
export { normalizeGhanaWhatsAppNumber } from "@/lib/phone";

const ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN;
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;
const API_VERSION = process.env.WHATSAPP_GRAPH_API_VERSION || "v23.0";
const DEFAULT_LANGUAGE = process.env.WHATSAPP_TEMPLATE_LANGUAGE || "en_US";


export function isWhatsAppConfigured(): boolean {
  return Boolean(ACCESS_TOKEN && PHONE_NUMBER_ID);
}

export function isWhatsAppOptInConfigured(): boolean {
  return isWhatsAppConfigured() && Boolean(process.env.WHATSAPP_OPT_IN_TEMPLATE_NAME);
}

export function isWhatsAppOrderStatusConfigured(): boolean {
  return isWhatsAppConfigured() && Boolean(process.env.WHATSAPP_ORDER_STATUS_TEMPLATE_NAME);
}

export function isWhatsAppDropConfigured(): boolean {
  return isWhatsAppConfigured() && Boolean(process.env.WHATSAPP_DROP_TEMPLATE_NAME);
}

type TemplateParameter = { type: "text"; text: string };

async function sendTemplate(input: {
  to: string;
  templateName: string;
  parameters?: TemplateParameter[];
}): Promise<boolean> {
  if (!isWhatsAppConfigured() || !input.templateName) return false;
  const to = normalizeGhanaWhatsAppNumber(input.to);
  if (!to) return false;

  try {
    const response = await fetch(
      `https://graph.facebook.com/${API_VERSION}/${PHONE_NUMBER_ID}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${ACCESS_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to,
          type: "template",
          template: {
            name: input.templateName,
            language: { code: DEFAULT_LANGUAGE },
            ...(input.parameters?.length
              ? {
                  components: [
                    {
                      type: "body",
                      parameters: input.parameters,
                    },
                  ],
                }
              : {}),
          },
        }),
      }
    );

    if (!response.ok) {
      console.error("[whatsapp] Meta API error:", await response.text());
      return false;
    }
    return true;
  } catch (error) {
    console.error("[whatsapp] Send failed:", error);
    return false;
  }
}

export async function sendWhatsAppOptInConfirmation(phone: string): Promise<boolean> {
  const templateName = process.env.WHATSAPP_OPT_IN_TEMPLATE_NAME || "";
  return sendTemplate({ to: phone, templateName });
}

export async function sendOrderWhatsAppUpdate(order: {
  orderNumber: string;
  phone: string;
  status: string;
  trackingNumber?: string | null;
  whatsappUpdatesOptIn?: boolean;
}): Promise<boolean> {
  if (!order.whatsappUpdatesOptIn) return false;
  const templateName = process.env.WHATSAPP_ORDER_STATUS_TEMPLATE_NAME || "";
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  return sendTemplate({
    to: order.phone,
    templateName,
    parameters: [
      { type: "text", text: order.orderNumber.slice(0, 100) },
      { type: "text", text: order.status.replace(/_/g, " ").slice(0, 100) },
      {
        type: "text",
        text: (order.trackingNumber || `${siteUrl}/track/${encodeURIComponent(order.orderNumber)}`).slice(0, 200),
      },
    ],
  });
}

export async function sendWhatsAppDropAlert(input: {
  phone: string;
  headline: string;
  url: string;
}): Promise<boolean> {
  const templateName = process.env.WHATSAPP_DROP_TEMPLATE_NAME || "";
  return sendTemplate({
    to: input.phone,
    templateName,
    parameters: [
      { type: "text", text: input.headline.slice(0, 150) },
      { type: "text", text: input.url.slice(0, 300) },
    ],
  });
}

// Exported only for email-compatible escaping in admin previews.
export function safeWhatsAppPreview(value: string): string {
  return escapeHtml(value).slice(0, 300);
}
