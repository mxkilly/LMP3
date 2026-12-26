import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DEFAULT_PRODUCT_VISUAL_MODEL } from "@/lib/productVisualization";
import { settingBoolean } from "@/lib/publicSettings";
import { getPublicSettings } from "@/lib/siteSettings.server";
import { aiVisualizationReadinessState, whatsappSystemReadinessState } from "@/lib/systemReadiness";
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

const ORDER_TEMPLATE_LABELS: Record<string, string> = {
  PLACED: "Order placed",
  PAYMENT_CONFIRMED: "Payment confirmed",
  CONFIRMED: "Order confirmed",
  PROCESSING: "Processing",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded",
};

async function getVisualizationCacheStatus() {
  try {
    const [groups, lastGeneration] = await Promise.all([
      prisma.productVisualization.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.productVisualization.findFirst({
        orderBy: { updatedAt: "desc" },
        select: { status: true, errorCode: true, updatedAt: true },
      }),
    ]);
    const counts = Object.fromEntries(groups.map((group) => [group.status, group._count._all]));
    return {
      reachable: true,
      total: Object.values(counts).reduce((sum, count) => sum + count, 0),
      ready: counts.READY ?? 0,
      pending: counts.PENDING ?? 0,
      failed: counts.FAILED ?? 0,
      lastGeneration: lastGeneration ? { ...lastGeneration, updatedAt: lastGeneration.updatedAt.toISOString() } : null,
    };
  } catch {
    return { reachable: false, total: 0, ready: 0, pending: 0, failed: 0, lastGeneration: null };
  }
}

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [whatsappReadiness, publicSettings, visualizationCache] = await Promise.all([
    getWhatsAppTemplateReadiness(),
    getPublicSettings(),
    getVisualizationCacheStatus(),
  ]);
  const whatsappEnvironment = getWhatsAppEnvironmentReadiness();
  const approvalStatuses = new Map(whatsappReadiness.templates.map((template) => [template.name, template.status]));
  const orderTemplates = whatsappEnvironment.orderTemplates.map((template) => ({
    ...template,
    group: "order" as const,
    label: ORDER_TEMPLATE_LABELS[template.event] || template.event,
    approvalStatus: template.configuredName ? approvalStatuses.get(template.configuredName) || "UNVERIFIED" : "NOT_CONFIGURED",
  }));
  const optionalTemplates = OPTIONAL_WHATSAPP_TEMPLATE_VARIABLES.map((variable) => {
    const configuredName = process.env[variable]?.trim() || null;
    return { group: "optional" as const, label: variable === "WHATSAPP_OPT_IN_TEMPLATE_NAME" ? "Marketing opt-in" : "Marketing drop alert", variable, configured: Boolean(configuredName), configuredName, approvalStatus: configuredName ? approvalStatuses.get(configuredName) || "UNVERIFIED" : "NOT_CONFIGURED" };
  });
  const aiHandoff = {
    ...whatsappEnvironment.aiHandoff,
    group: "ai" as const,
    label: "AI/Admin handoff",
    variable: "WHATSAPP_AI_HANDOFF_TEMPLATE_NAME",
    approvalStatus: whatsappEnvironment.aiHandoff.configuredName
      ? approvalStatuses.get(whatsappEnvironment.aiHandoff.configuredName) || "UNVERIFIED"
      : "NOT_CONFIGURED",
  };
  const whatsappTemplates = [...orderTemplates, aiHandoff, ...optionalTemplates];
  const approvedTemplateCount = whatsappTemplates.filter((template) => template.approvalStatus === "APPROVED").length;
  const requiredTemplates = [...orderTemplates, aiHandoff];
  const templateApprovalsVerified = whatsappReadiness.approvalCheck === "VERIFIED"
    && requiredTemplates.every((template) => template.configured && template.approvalStatus === "APPROVED");
  const whatsappStatus = whatsappSystemReadinessState({
    accessTokenConfigured: whatsappEnvironment.accessTokenConfigured,
    phoneNumberIdConfigured: whatsappEnvironment.phoneNumberIdConfigured,
    businessAccountIdConfigured: whatsappEnvironment.businessAccountIdConfigured,
    webhookReady: whatsappEnvironment.webhook.ready,
    allOrderTemplatesConfigured: whatsappEnvironment.allDedicatedOrderTemplatesConfigured,
    aiHandoffConfigured: whatsappEnvironment.aiHandoff.configured,
    templateApprovalsVerified,
  });
  const visualModel = process.env.OPENAI_PRODUCT_VISUAL_MODEL?.trim() || DEFAULT_PRODUCT_VISUAL_MODEL;
  const visualizationEnvironment = {
    featureEnabled: settingBoolean(publicSettings.ai_product_visualization_enabled, false),
    openAiConfigured: all("OPENAI_API_KEY"),
    blobConfigured: all("BLOB_READ_WRITE_TOKEN"),
    modelConfigured: Boolean(visualModel),
    cacheReachable: visualizationCache.reachable,
  };
  const visualizationStatus = aiVisualizationReadinessState(visualizationEnvironment);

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
      id: "ai-visualization",
      name: "AI Product Visualization",
      configured: visualizationEnvironment.openAiConfigured && visualizationEnvironment.blobConfigured && visualizationEnvironment.modelConfigured,
      ready: visualizationStatus === "READY",
      status: visualizationStatus,
      required: false,
      variables: ["OPENAI_API_KEY", "BLOB_READ_WRITE_TOKEN", "OPENAI_PRODUCT_VISUAL_MODEL"],
      purpose: "Supplementary female/male model presentations without changing catalog photography",
      readiness: {
        kind: "ai-visualization",
        ...visualizationEnvironment,
        model: visualModel,
        cache: visualizationCache,
      },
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
      ready: whatsappStatus === "READY",
      status: whatsappStatus,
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
        kind: "whatsapp",
        approvalCheck: whatsappReadiness.approvalCheck,
        approvedTemplateCount,
        templates: whatsappTemplates,
        accessTokenConfigured: whatsappEnvironment.accessTokenConfigured,
        phoneNumberIdConfigured: whatsappEnvironment.phoneNumberIdConfigured,
        senderCredentialsConfigured: whatsappEnvironment.senderCredentialsConfigured,
        businessAccountIdConfigured: whatsappEnvironment.businessAccountIdConfigured,
        graphApiVersion: whatsappEnvironment.graphApiVersion,
        language: whatsappEnvironment.language,
        allDedicatedOrderTemplatesConfigured: whatsappEnvironment.allDedicatedOrderTemplatesConfigured,
        aiHandoffConfigured: whatsappEnvironment.aiHandoff.configured,
        templateApprovalsVerified,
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
