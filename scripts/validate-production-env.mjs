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

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
  errors.push("DATABASE_URL is missing. Connect a managed PostgreSQL database to the Vercel project.");
} else if (!/^postgres(?:ql)?:\/\//i.test(databaseUrl)) {
  errors.push("DATABASE_URL must begin with postgres:// or postgresql://.");
}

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
  errors.push("NEXT_PUBLIC_PAYSTACK_ENABLED is missing; set it explicitly to false or true.");
} else if (!["true", "false"].includes(paystackFlag)) {
  errors.push("NEXT_PUBLIC_PAYSTACK_ENABLED must be true or false.");
}
const vercelEnvironment = process.env.VERCEL_ENV?.trim();
const paystackEnvironment = process.env.PAYSTACK_ENVIRONMENT?.trim();
const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
if (vercelEnvironment === "production" && paystackFlag !== "false") {
  errors.push("NEXT_PUBLIC_PAYSTACK_ENABLED must remain false in Production until the live rollout is explicitly approved.");
}
if (paystackFlag === "true") {
  if (paystackEnvironment !== "test") errors.push("Enabled Preview Paystack checkout must use PAYSTACK_ENVIRONMENT=test.");
  if (!paystackSecret?.startsWith("sk_test_")) errors.push("Enabled Preview Paystack checkout requires a server-only sk_test_ PAYSTACK_SECRET_KEY.");
  if (!present("CRON_SECRET")) errors.push("CRON_SECRET is required when Paystack checkout is enabled.");
}
if (paystackSecret || paystackEnvironment) {
  if (!paystackSecret || !paystackEnvironment) errors.push("PAYSTACK_SECRET_KEY and PAYSTACK_ENVIRONMENT must be configured together.");
  if (paystackEnvironment && !["test", "live"].includes(paystackEnvironment)) errors.push("PAYSTACK_ENVIRONMENT must be test or live.");
  if (paystackEnvironment === "test" && paystackSecret && !paystackSecret.startsWith("sk_test_")) errors.push("PAYSTACK_ENVIRONMENT=test requires an sk_test_ secret key.");
  if (paystackEnvironment === "live" && paystackSecret && !paystackSecret.startsWith("sk_live_")) errors.push("PAYSTACK_ENVIRONMENT=live requires an sk_live_ secret key.");
  if (vercelEnvironment !== "production" && paystackEnvironment === "live") errors.push("Live Paystack credentials are not allowed outside the Production environment.");
}
if (present("ENABLE_UNSAFE_ONLINE_PAYMENTS")) {
  errors.push("Remove ENABLE_UNSAFE_ONLINE_PAYMENTS; it is not a supported payment control.");
}

requirePair("UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "distributed rate limiting");
requirePair("NEXT_PUBLIC_TAWK_PROPERTY_ID", "NEXT_PUBLIC_TAWK_WIDGET_ID", "Tawk.to chat");

if (!present("BLOB_READ_WRITE_TOKEN")) warnings.push("BLOB_READ_WRITE_TOKEN is missing; persistent administrator image uploads will be unavailable.");
if (!present("UPSTASH_REDIS_REST_URL") && !present("UPSTASH_REDIS_REST_TOKEN")) warnings.push("Upstash Redis is not configured; rate limits fall back to per-instance memory.");

if (present("RESEND_API_KEY") || present("FROM_EMAIL") || present("ADMIN_EMAIL")) {
  if (!present("RESEND_API_KEY")) errors.push("RESEND_API_KEY is required when email delivery variables are configured.");
  if (!present("FROM_EMAIL")) errors.push("FROM_EMAIL is required when RESEND_API_KEY is configured.");
  if (!present("ADMIN_EMAIL")) warnings.push("ADMIN_EMAIL is missing; customer emails may work, but store-owner order alerts will not be sent.");
} else {
  warnings.push("Resend is not configured; password resets, receipts, status updates and stock notifications will not be delivered by email.");
}

const whatsappVariables = [
  "WHATSAPP_ACCESS_TOKEN",
  "WHATSAPP_PHONE_NUMBER_ID",
  "WHATSAPP_OPT_IN_TEMPLATE_NAME",
  "WHATSAPP_ORDER_STATUS_TEMPLATE_NAME",
  "WHATSAPP_DROP_TEMPLATE_NAME",
];
const configuredWhatsAppVariables = whatsappVariables.filter(present);
if (configuredWhatsAppVariables.length > 0 && configuredWhatsAppVariables.length !== whatsappVariables.length) {
  errors.push(`WhatsApp Cloud API is partially configured. Provide all of: ${whatsappVariables.join(", ")}.`);
} else if (configuredWhatsAppVariables.length === 0) {
  warnings.push("WhatsApp Cloud API is not configured; the support link can still work, but automated template messages and campaigns are disabled.");
}

if (present("NEXT_PUBLIC_WHATSAPP_NUMBER") && !/^\d{10,15}$/.test(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER.trim())) {
  errors.push("NEXT_PUBLIC_WHATSAPP_NUMBER must contain digits only, including country code, with no +, spaces, or punctuation.");
}

if (warnings.length) {
  console.warn("\nProduction environment warnings:\n");
  warnings.forEach((warning) => console.warn(`- ${warning}`));
}
if (errors.length) {
  console.error("\nProduction environment validation failed:\n");
  errors.forEach((error) => console.error(`- ${error}`));
  console.error("\nConfigure the Vercel Production variables, then redeploy.\n");
  process.exit(1);
}
console.log("Production environment validation passed.");
