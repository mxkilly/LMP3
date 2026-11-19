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

export function buildOrderTemplateParameters(input: {
  customerName: string;
  orderNumber: string;
  trackingReference: string;
}): WhatsAppTemplateParameter[] {
  return [
    { type: "text", text: input.customerName.slice(0, 100) },
    { type: "text", text: input.orderNumber.slice(0, 100) },
    { type: "text", text: input.trackingReference.slice(0, 300) },
  ];
}

export function buildAiHandoffTemplateParameters(input: {
  topic?: string | null;
  orderReference?: string | null;
  summary: string;
  adminUrl: string;
}): WhatsAppTemplateParameter[] {
  return [
    { type: "text", text: (input.topic || "Customer support").slice(0, 100) },
    { type: "text", text: (input.orderReference || "Not supplied").slice(0, 100) },
    { type: "text", text: input.summary.slice(0, 500) },
    { type: "text", text: input.adminUrl.slice(0, 300) },
  ];
}

export function getWhatsAppEnvironmentReadiness(
  environment: NodeJS.ProcessEnv = process.env
) {
  const config = getWhatsAppConfig(environment);
  const orderTemplates = ORDER_WHATSAPP_EVENTS.map((event) => {
    const variable = EVENT_TEMPLATE_VARIABLES[event];
    const configuredName = environment[variable]?.trim() || null;
    return { event, variable, configured: Boolean(configuredName), configuredName };
  });
  const aiHandoffName = environment.WHATSAPP_AI_HANDOFF_TEMPLATE_NAME?.trim() || null;
  const webhookVerifyTokenConfigured = Boolean(environment.WHATSAPP_WEBHOOK_VERIFY_TOKEN?.trim());
  const appSecretConfigured = Boolean(environment.WHATSAPP_APP_SECRET?.trim());

  return {
    accessTokenConfigured: Boolean(config.accessToken),
    phoneNumberIdConfigured: Boolean(config.phoneNumberId),
    senderCredentialsConfigured: Boolean(config.accessToken && config.phoneNumberId),
    businessAccountIdConfigured: Boolean(config.businessAccountId),
    graphApiVersion: config.apiVersion,
    language: config.language,
    orderTemplates,
    allDedicatedOrderTemplatesConfigured: orderTemplates.every((template) => template.configured),
    legacyOrderTemplateConfigured: Boolean(environment.WHATSAPP_ORDER_STATUS_TEMPLATE_NAME?.trim()),
    aiHandoff: {
      configured: Boolean(aiHandoffName),
      configuredName: aiHandoffName,
    },
    retryWorkerEnabled:
      environment.AI_HANDOFF_WHATSAPP_RETRY_WORKER_ENABLED?.trim().toLowerCase() === "true",
    webhook: {
      verifyTokenConfigured: webhookVerifyTokenConfigured,
      appSecretConfigured,
      ready: webhookVerifyTokenConfigured && appSecretConfigured,
    },
  };
}

export function getAiHandoffWhatsAppReadiness(input: {
  environment?: NodeJS.ProcessEnv;
  recipientConfigured: boolean;
  templateApprovalStatus: string;
}) {
  const environment = input.environment ?? process.env;
  const readiness = getWhatsAppEnvironmentReadiness(environment);
  const issues: string[] = [];

  if (!readiness.senderCredentialsConfigured) {
    issues.push("Configure the WhatsApp access token and phone number ID.");
  }
  if (!readiness.aiHandoff.configured) {
    issues.push("Configure WHATSAPP_AI_HANDOFF_TEMPLATE_NAME.");
  } else if (input.templateApprovalStatus !== "APPROVED") {
    issues.push(`The AI handoff template is not approved by Meta (${input.templateApprovalStatus}).`);
  }
  if (!input.recipientConfigured) {
    issues.push("Add a valid Admin WhatsApp recipient.");
  }
  if (!readiness.retryWorkerEnabled) {
    issues.push("Configure the external retry scheduler before enabling the retry worker.");
  }

  return { ready: issues.length === 0, issues };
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
