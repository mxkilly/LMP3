export const ORDER_WHATSAPP_EVENTS = [
  "ORDER_PLACED",
  "PAYMENT_CONFIRMED",
  "ORDER_CONFIRMED",
  "ORDER_PROCESSING",
  "ORDER_SHIPPED",
  "ORDER_DELIVERED",
  "ORDER_CANCELLED",
  "ORDER_REFUNDED",
] as const;

export type OrderWhatsAppEvent = (typeof ORDER_WHATSAPP_EVENTS)[number];
export type WhatsAppTemplateParameter = { type: "text"; text: string };

export const EVENT_TEMPLATE_VARIABLES: Record<OrderWhatsAppEvent, string> = {
  ORDER_PLACED: "WHATSAPP_ORDER_PLACED_TEMPLATE_NAME",
  PAYMENT_CONFIRMED: "WHATSAPP_PAYMENT_CONFIRMED_TEMPLATE_NAME",
  ORDER_CONFIRMED: "WHATSAPP_ORDER_CONFIRMED_TEMPLATE_NAME",
  ORDER_PROCESSING: "WHATSAPP_ORDER_PROCESSING_TEMPLATE_NAME",
  ORDER_SHIPPED: "WHATSAPP_ORDER_SHIPPED_TEMPLATE_NAME",
  ORDER_DELIVERED: "WHATSAPP_ORDER_DELIVERED_TEMPLATE_NAME",
  ORDER_CANCELLED: "WHATSAPP_ORDER_CANCELLED_TEMPLATE_NAME",
  ORDER_REFUNDED: "WHATSAPP_ORDER_REFUNDED_TEMPLATE_NAME",
};

export const EVENT_LABELS: Record<OrderWhatsAppEvent, string> = {
  ORDER_PLACED: "Order placed",
  PAYMENT_CONFIRMED: "Payment confirmed",
  ORDER_CONFIRMED: "Order confirmed",
  ORDER_PROCESSING: "Order processing",
  ORDER_SHIPPED: "Order shipped",
  ORDER_DELIVERED: "Order delivered",
  ORDER_CANCELLED: "Order cancelled",
  ORDER_REFUNDED: "Order refunded",
};

export function getWhatsAppConfig(environment: NodeJS.ProcessEnv = process.env) {
  return {
    accessToken: environment.WHATSAPP_ACCESS_TOKEN?.trim() || "",
    phoneNumberId: environment.WHATSAPP_PHONE_NUMBER_ID?.trim() || "",
    businessAccountId: environment.WHATSAPP_BUSINESS_ACCOUNT_ID?.trim() || "",
    apiVersion: environment.WHATSAPP_GRAPH_API_VERSION?.trim() || "v23.0",
    language: environment.WHATSAPP_TEMPLATE_LANGUAGE?.trim() || "en_US",
  };
}

export function isWhatsAppConfigured(environment: NodeJS.ProcessEnv = process.env): boolean {
  const config = getWhatsAppConfig(environment);
  return Boolean(config.accessToken && config.phoneNumberId);
}

export function templateNameForOrderEvent(event: OrderWhatsAppEvent, environment: NodeJS.ProcessEnv = process.env) {
  return environment[EVENT_TEMPLATE_VARIABLES[event]]?.trim()
    || environment.WHATSAPP_ORDER_STATUS_TEMPLATE_NAME?.trim()
    || "";
}

export function buildWhatsAppTemplatePayload(input: {
  to: string;
  templateName: string;
  language?: string;
  parameters?: WhatsAppTemplateParameter[];
}) {
  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: input.to,
    type: "template",
    template: {
      name: input.templateName,
      language: { code: input.language || "en_US" },
      ...(input.parameters?.length ? { components: [{ type: "body", parameters: input.parameters }] } : {}),
    },
  };
}

export function orderWhatsAppEventsForTransition(input: {
  previousStatus?: string | null;
  nextStatus: string;
  previousPaymentStatus?: string | null;
  nextPaymentStatus: string;
}): OrderWhatsAppEvent[] {
  const events: OrderWhatsAppEvent[] = [];
  if (input.previousPaymentStatus !== input.nextPaymentStatus && input.nextPaymentStatus === "PAID") events.push("PAYMENT_CONFIRMED");
  if (input.previousPaymentStatus !== input.nextPaymentStatus && input.nextPaymentStatus === "REFUNDED") events.push("ORDER_REFUNDED");
  if (input.previousStatus !== input.nextStatus) {
    const byStatus: Record<string, OrderWhatsAppEvent> = {
      CONFIRMED: "ORDER_CONFIRMED",
      PROCESSING: "ORDER_PROCESSING",
      SHIPPED: "ORDER_SHIPPED",
      DELIVERED: "ORDER_DELIVERED",
      CANCELLED: "ORDER_CANCELLED",
    };
    const event = byStatus[input.nextStatus];
    if (event) events.push(event);
  }
  return [...new Set(events)];
}
