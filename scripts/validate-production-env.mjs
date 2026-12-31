import { validateDatabaseConnectionEnvironment } from "./database-connection-env.mjs";

const errors = [];
const warnings = [];

function present(name) {
  return Boolean(process.env[name]?.trim());
}

function requirePair(first, second, purpose) {
  if (present(first) !== present(second)) {
    errors.push(`${first} and ${second} must be configured together for ${purpose}.`);
  }
}

errors.push(...validateDatabaseConnectionEnvironment(process.env));

const authSecret = (process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET)?.trim();
if (!authSecret) errors.push("AUTH_SECRET is missing.");
else if (authSecret.length < 48) errors.push("AUTH_SECRET must contain at least 48 characters.");

const adminSetupToken = process.env.ADMIN_SETUP_TOKEN?.trim();
if (!adminSetupToken) errors.push("ADMIN_SETUP_TOKEN is missing.");
else if (adminSetupToken.length < 48) errors.push("ADMIN_SETUP_TOKEN must contain at least 48 characters.");
else if (authSecret && adminSetupToken === authSecret) errors.push("ADMIN_SETUP_TOKEN must be different from AUTH_SECRET.");

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
if (!siteUrl) {
  errors.push("NEXT_PUBLIC_SITE_URL is missing.");
} else {
  try {
    const parsed = new URL(siteUrl);
    if (parsed.protocol !== "https:") errors.push("NEXT_PUBLIC_SITE_URL must use https://.");
    if (parsed.pathname !== "/" || parsed.search || parsed.hash) {
      errors.push("NEXT_PUBLIC_SITE_URL must contain only the site origin, without a path, query, hash, or trailing path.");
    }
  } catch {
    errors.push("NEXT_PUBLIC_SITE_URL must be a valid absolute URL.");
  }
}

const paystackFlag = process.env.NEXT_PUBLIC_PAYSTACK_ENABLED?.trim();
if (!paystackFlag) {
  errors.push("NEXT_PUBLIC_PAYSTACK_ENABLED is missing; set it to false for this release.");
} else if (paystackFlag !== "false") {
  errors.push("NEXT_PUBLIC_PAYSTACK_ENABLED must remain false until expiring inventory reservations are implemented.");
}
if (present("ENABLE_UNSAFE_ONLINE_PAYMENTS")) {
  errors.push("Remove ENABLE_UNSAFE_ONLINE_PAYMENTS. Online payment endpoints are intentionally blocked in this release.");
}

requirePair("UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "distributed rate limiting");
requirePair("NEXT_PUBLIC_TAWK_PROPERTY_ID", "NEXT_PUBLIC_TAWK_WIDGET_ID", "Tawk.to chat");

for (const key of ["NEXT_PUBLIC_OPENAI_API_KEY", "NEXT_PUBLIC_GEMINI_API_KEY", "NEXT_PUBLIC_FAL_KEY"]) {
  if (present(key)) errors.push(`Remove ${key}. AI provider keys must remain server-only.`);
}
for (const publicModelVariable of ["NEXT_PUBLIC_OPENAI_ASSISTANT_MODEL", "NEXT_PUBLIC_OPENAI_ASSISTANT_FAST_MODEL"]) {
  if (present(publicModelVariable)) errors.push(`Remove ${publicModelVariable}. AI model routing must remain server-only.`);
}
if (!present("OPENAI_API_KEY") && !present("GEMINI_API_KEY")) {
  warnings.push("No AI chat key is configured; keep the AI Assistant disabled in Admin until the selected provider has a server-side key.");
}
if (present("OPENAI_ASSISTANT_MODEL") && !/^[a-z0-9][a-z0-9._-]{1,99}$/i.test(process.env.OPENAI_ASSISTANT_MODEL.trim())) {
  errors.push("OPENAI_ASSISTANT_MODEL must be a valid model identifier without spaces.");
}
if (present("OPENAI_ASSISTANT_FAST_MODEL") && !/^[a-z0-9][a-z0-9._-]{1,99}$/i.test(process.env.OPENAI_ASSISTANT_FAST_MODEL.trim())) {
  errors.push("OPENAI_ASSISTANT_FAST_MODEL must be a valid model identifier without spaces.");
}
if (present("GEMINI_ASSISTANT_MODEL") && !/^[a-z0-9][a-z0-9._-]{1,99}$/i.test(process.env.GEMINI_ASSISTANT_MODEL.trim())) {
  errors.push("GEMINI_ASSISTANT_MODEL must be a valid model identifier without spaces.");
}
if (present("BACKGROUND_REMOVAL_PROVIDER") && !["fal", "removebg"].includes(process.env.BACKGROUND_REMOVAL_PROVIDER.trim())) {
  errors.push("BACKGROUND_REMOVAL_PROVIDER must be fal or removebg.");
}
if (process.env.BACKGROUND_REMOVAL_PROVIDER?.trim() === "fal" && !present("FAL_KEY")) {
  warnings.push("fal background removal is selected but FAL_KEY is missing; removal will remain unavailable.");
}
if (present("AI_HANDOFF_WHATSAPP_RETRY_WORKER_ENABLED") && !/^(true|false)$/i.test(process.env.AI_HANDOFF_WHATSAPP_RETRY_WORKER_ENABLED.trim())) {
  errors.push("AI_HANDOFF_WHATSAPP_RETRY_WORKER_ENABLED must be true or false.");
}
if (!present("CRON_SECRET")) {
  warnings.push("CRON_SECRET is missing; keep the AI Assistant disabled until scheduled retention cleanup is secured.");
} else if (process.env.CRON_SECRET.trim().length < 32) {
  errors.push("CRON_SECRET must contain at least 32 characters.");
}

if (!present("BLOB_READ_WRITE_TOKEN")) warnings.push("BLOB_READ_WRITE_TOKEN is missing; persistent administrator image uploads will be unavailable.");
if (!present("UPSTASH_REDIS_REST_URL") && !present("UPSTASH_REDIS_REST_TOKEN")) warnings.push("Upstash Redis is not configured; rate limits fall back to per-instance memory.");

if (present("RESEND_API_KEY") || present("FROM_EMAIL") || present("ADMIN_EMAIL")) {
  if (!present("RESEND_API_KEY")) errors.push("RESEND_API_KEY is required when email delivery variables are configured.");
  if (!present("FROM_EMAIL")) errors.push("FROM_EMAIL is required when RESEND_API_KEY is configured.");
  if (!present("ADMIN_EMAIL")) warnings.push("ADMIN_EMAIL is missing; customer emails may work, but store-owner order alerts will not be sent.");
} else {
  warnings.push("Resend is not configured; password resets, receipts, status updates and stock notifications will not be delivered by email.");
}

const whatsappCredentials = ["WHATSAPP_ACCESS_TOKEN", "WHATSAPP_PHONE_NUMBER_ID"];
const dedicatedOrderTemplateVariables = [
  "WHATSAPP_ORDER_PLACED_TEMPLATE_NAME",
  "WHATSAPP_PAYMENT_CONFIRMED_TEMPLATE_NAME",
  "WHATSAPP_ORDER_CONFIRMED_TEMPLATE_NAME",
  "WHATSAPP_ORDER_PROCESSING_TEMPLATE_NAME",
  "WHATSAPP_ORDER_SHIPPED_TEMPLATE_NAME",
  "WHATSAPP_ORDER_DELIVERED_TEMPLATE_NAME",
  "WHATSAPP_ORDER_CANCELLED_TEMPLATE_NAME",
  "WHATSAPP_ORDER_REFUNDED_TEMPLATE_NAME",
];
const whatsappTemplates = [
  "WHATSAPP_OPT_IN_TEMPLATE_NAME",
  "WHATSAPP_DROP_TEMPLATE_NAME",
  ...dedicatedOrderTemplateVariables,
  "WHATSAPP_AI_HANDOFF_TEMPLATE_NAME",
];
const configuredWhatsAppCredentials = whatsappCredentials.filter(present);
const configuredWhatsAppTemplates = whatsappTemplates.filter(present);
if (configuredWhatsAppCredentials.length === 1) {
  errors.push(`WhatsApp Cloud API credentials are partial. Configure both: ${whatsappCredentials.join(", ")}.`);
} else if (configuredWhatsAppCredentials.length === 0 && configuredWhatsAppTemplates.length > 0) {
  errors.push(`WhatsApp template names are configured without ${whatsappCredentials.join(" and ")}.`);
} else if (configuredWhatsAppCredentials.length === 0) {
  warnings.push("WhatsApp Cloud API is not configured; the support link can still work, but automated template messages and campaigns are disabled.");
} else if (configuredWhatsAppTemplates.length === 0) {
  warnings.push("WhatsApp Cloud API credentials are configured, but no template names are set; automated messages remain disabled.");
}
const configuredDedicatedOrderTemplates = dedicatedOrderTemplateVariables.filter(present);
if (configuredDedicatedOrderTemplates.length > 0 && configuredDedicatedOrderTemplates.length !== dedicatedOrderTemplateVariables.length) {
  const missing = dedicatedOrderTemplateVariables.filter((name) => !present(name));
  errors.push(`WhatsApp automated order notifications require all eight dedicated order template variables. Missing: ${missing.join(", ")}.`);
}
if (present("WHATSAPP_ORDER_STATUS_TEMPLATE_NAME")) {
  errors.push("Remove WHATSAPP_ORDER_STATUS_TEMPLATE_NAME. Fresh Production configuration must use all eight dedicated order template variables without the legacy fallback.");
}
if (configuredWhatsAppCredentials.length === 2 && !present("WHATSAPP_BUSINESS_ACCOUNT_ID")) {
  warnings.push("WHATSAPP_BUSINESS_ACCOUNT_ID is missing; Admin can show configured templates but cannot verify Meta approval status.");
}

requirePair("WHATSAPP_WEBHOOK_VERIFY_TOKEN", "WHATSAPP_APP_SECRET", "WhatsApp webhook verification");

for (const publicSecret of [
  "NEXT_PUBLIC_WHATSAPP_ACCESS_TOKEN",
  "NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER_ID",
  "NEXT_PUBLIC_WHATSAPP_BUSINESS_ACCOUNT_ID",
  "NEXT_PUBLIC_WHATSAPP_WEBHOOK_VERIFY_TOKEN",
  "NEXT_PUBLIC_WHATSAPP_APP_SECRET",
]) {
  if (present(publicSecret)) errors.push(`Remove ${publicSecret}. WhatsApp Cloud API credentials and webhook secrets must remain server-only.`);
}

if (present("WHATSAPP_GRAPH_API_VERSION") && !/^v\d+\.\d+$/.test(process.env.WHATSAPP_GRAPH_API_VERSION.trim())) {
  errors.push("WHATSAPP_GRAPH_API_VERSION must use Meta's vNN.N format, for example v23.0.");
}
if (present("WHATSAPP_TEMPLATE_LANGUAGE") && !/^[a-z]{2}(?:_[A-Z]{2})?$/.test(process.env.WHATSAPP_TEMPLATE_LANGUAGE.trim())) {
  errors.push("WHATSAPP_TEMPLATE_LANGUAGE must use a Meta locale code such as en_US.");
}
if (present("WHATSAPP_AI_HANDOFF_TEMPLATE_NAME") && process.env.AI_HANDOFF_WHATSAPP_RETRY_WORKER_ENABLED?.trim().toLowerCase() !== "true") {
  warnings.push("AI handoff WhatsApp alerts remain disabled until a dedicated external retry scheduler is configured and AI_HANDOFF_WHATSAPP_RETRY_WORKER_ENABLED=true.");
}

if (present("NEXT_PUBLIC_WHATSAPP_NUMBER") && !/^\d{10,15}$/.test(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER.trim())) {
  errors.push("NEXT_PUBLIC_WHATSAPP_NUMBER must contain digits only, including country code, with no +, spaces, or punctuation.");
}

if (warnings.length) {
  console.warn("\nDeployment environment warnings:\n");
  warnings.forEach((warning) => console.warn(`- ${warning}`));
}
if (errors.length) {
  console.error("\nDeployment environment validation failed:\n");
  errors.forEach((error) => console.error(`- ${error}`));
  console.error("\nConfigure the Vercel Preview or Production variables for this deployment target, then redeploy.\n");
  process.exit(1);
}
console.log("Deployment environment validation passed.");
