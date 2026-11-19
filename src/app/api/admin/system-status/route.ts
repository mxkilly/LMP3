import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getWhatsAppTemplateReadiness } from "@/lib/whatsapp";
import { getWhatsAppEnvironmentReadiness } from "@/lib/whatsappProtocol";

function all(...names: string[]): boolean {
  return names.every((name) => Boolean(process.env[name]?.trim()));
}

function one(...names: string[]): boolean {
  return names.some((name) => Boolean(process.env[name]?.trim()));
}

const OPTIONAL_WHATSAPP_TEMPLATE_VARIABLES = [
  "WHATSAPP_OPT_IN_TEMPLATE_NAME",
  "WHATSAPP_DROP_TEMPLATE_NAME",
] as const;

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const whatsappReadiness = await getWhatsAppTemplateReadiness();
  const whatsappEnvironment = getWhatsAppEnvironmentReadiness();
  const approvalStatuses = new Map(whatsappReadiness.templates.map((template) => [template.name, template.status]));
  const orderTemplates = whatsappEnvironment.orderTemplates.map((template) => ({
    ...template,
    approvalStatus: template.configuredName ? approvalStatuses.get(template.configuredName) || "UNVERIFIED" : "NOT_CONFIGURED",
  }));
  const optionalTemplates = OPTIONAL_WHATSAPP_TEMPLATE_VARIABLES.map((variable) => {
    const configuredName = process.env[variable]?.trim() || null;
    return { variable, configured: Boolean(configuredName), configuredName, approvalStatus: configuredName ? approvalStatuses.get(configuredName) || "UNVERIFIED" : "NOT_CONFIGURED" };
  });
  const aiHandoff = {
    ...whatsappEnvironment.aiHandoff,
    variable: "WHATSAPP_AI_HANDOFF_TEMPLATE_NAME",
    approvalStatus: whatsappEnvironment.aiHandoff.configuredName
      ? approvalStatuses.get(whatsappEnvironment.aiHandoff.configuredName) || "UNVERIFIED"
      : "NOT_CONFIGURED",
  };
  const whatsappTemplates = [...orderTemplates, aiHandoff, ...optionalTemplates];
  const approvedTemplateCount = whatsappTemplates.filter((template) => template.approvalStatus === "APPROVED").length;
  const configuredWhatsAppTemplates = whatsappTemplates.filter((template) => template.configured);

  const services = [
    {
      id: "database",
      name: "PostgreSQL database",
      configured: all("DATABASE_URL"),
      required: true,
      variables: ["DATABASE_URL"],
      purpose: "Orders, products, accounts, settings and migrations",
    },
    {
      id: "auth",
      name: "Authentication secret",
      configured: all("AUTH_SECRET"),
      required: true,
      variables: ["AUTH_SECRET"],
      purpose: "Secure customer and administrator sessions",
    },
    {
      id: "blob",
      name: "Vercel Blob",
      configured: all("BLOB_READ_WRITE_TOKEN"),
      required: false,
      variables: ["BLOB_READ_WRITE_TOKEN"],
      purpose: "Persistent product, banner, logo and social-preview image uploads",
    },
    {
      id: "email",
      name: "Resend email",
      configured: all("RESEND_API_KEY", "FROM_EMAIL"),
      required: false,
      variables: ["RESEND_API_KEY", "FROM_EMAIL", "ADMIN_EMAIL"],
      purpose: "Order confirmations, password resets, admin alerts and stock notices",
    },
    {
      id: "redis",
      name: "Upstash Redis",
      configured: all("UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"),
      required: false,
      variables: ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"],
      purpose: "Shared production rate limits across server instances",
    },
    {
      id: "whatsapp",
      name: "WhatsApp Cloud API",
      configured: whatsappEnvironment.senderCredentialsConfigured,
      ready: whatsappReadiness.approvalCheck === "VERIFIED" && configuredWhatsAppTemplates.length > 0 && configuredWhatsAppTemplates.every((template) => template.approvalStatus === "APPROVED"),
      required: false,
      variables: [
        "WHATSAPP_ACCESS_TOKEN",
        "WHATSAPP_PHONE_NUMBER_ID",
        "WHATSAPP_BUSINESS_ACCOUNT_ID",
        "WHATSAPP_GRAPH_API_VERSION",
        "WHATSAPP_TEMPLATE_LANGUAGE",
        ...orderTemplates.map((template) => template.variable),
        "WHATSAPP_AI_HANDOFF_TEMPLATE_NAME",
        "AI_HANDOFF_WHATSAPP_RETRY_WORKER_ENABLED",
        "WHATSAPP_WEBHOOK_VERIFY_TOKEN",
        "WHATSAPP_APP_SECRET",
        ...OPTIONAL_WHATSAPP_TEMPLATE_VARIABLES,
      ],
      purpose: "Opt-in marketing templates and duplicate-safe transactional order updates",
      readiness: {
        approvalCheck: whatsappReadiness.approvalCheck,
        approvedTemplateCount,
        templates: whatsappTemplates,
        senderCredentialsConfigured: whatsappEnvironment.senderCredentialsConfigured,
        businessAccountIdConfigured: whatsappEnvironment.businessAccountIdConfigured,
        graphApiVersion: whatsappEnvironment.graphApiVersion,
        language: whatsappEnvironment.language,
        allDedicatedOrderTemplatesConfigured: whatsappEnvironment.allDedicatedOrderTemplatesConfigured,
        retryWorkerEnabled: whatsappEnvironment.retryWorkerEnabled,
        webhook: whatsappEnvironment.webhook,
        legacyOrderTemplateConfigured: whatsappEnvironment.legacyOrderTemplateConfigured,
      },
    },
    {
      id: "tawk",
      name: "Tawk.to chat",
      configured: all("NEXT_PUBLIC_TAWK_PROPERTY_ID", "NEXT_PUBLIC_TAWK_WIDGET_ID"),
      required: false,
      variables: ["NEXT_PUBLIC_TAWK_PROPERTY_ID", "NEXT_PUBLIC_TAWK_WIDGET_ID"],
      purpose: "Live customer support chat",
    },
    {
      id: "remove-bg",
      name: "remove.bg",
      configured: all("REMOVE_BG_API_KEY"),
      required: false,
      variables: ["REMOVE_BG_API_KEY", "NEXT_PUBLIC_REMOVE_BG_ENABLED"],
      purpose: "Optional administrator background removal for product images",
    },
    {
      id: "paystack",
      name: "Paystack",
      configured: process.env.NEXT_PUBLIC_PAYSTACK_ENABLED === "true" && one("PAYSTACK_SECRET_KEY"),
      required: false,
      intentionallyDisabled: true,
      variables: ["NEXT_PUBLIC_PAYSTACK_ENABLED", "PAYSTACK_SECRET_KEY"],
      purpose: "Online card payment (intentionally disabled in this release)",
    },
  ];

  return NextResponse.json({ services });
}
