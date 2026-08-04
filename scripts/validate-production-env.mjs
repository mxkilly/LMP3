const errors = [];
const warnings = [];

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
  errors.push("DATABASE_URL is missing. Connect a managed PostgreSQL database to the Vercel project.");
} else if (!/^postgres(?:ql)?:\/\//i.test(databaseUrl)) {
  errors.push("DATABASE_URL must be a PostgreSQL connection string beginning with postgres:// or postgresql://.");
}

const authSecret = (process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET)?.trim();
if (!authSecret) {
  errors.push("AUTH_SECRET is missing.");
} else if (authSecret.length < 48) {
  errors.push("AUTH_SECRET must contain at least 48 characters.");
}

const adminSetupToken = process.env.ADMIN_SETUP_TOKEN?.trim();
if (!adminSetupToken) {
  errors.push("ADMIN_SETUP_TOKEN is missing.");
} else if (adminSetupToken.length < 48) {
  errors.push("ADMIN_SETUP_TOKEN must contain at least 48 characters.");
} else if (authSecret && adminSetupToken === authSecret) {
  errors.push("ADMIN_SETUP_TOKEN must be different from AUTH_SECRET.");
}

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
if (!siteUrl) {
  errors.push("NEXT_PUBLIC_SITE_URL is missing.");
} else {
  try {
    const parsedSiteUrl = new URL(siteUrl);
    if (parsedSiteUrl.protocol !== "https:") {
      errors.push("NEXT_PUBLIC_SITE_URL must be an https:// URL.");
    }
    if (parsedSiteUrl.pathname !== "/" || parsedSiteUrl.search || parsedSiteUrl.hash) {
      errors.push("NEXT_PUBLIC_SITE_URL must contain only the site origin, without a path, query, or fragment.");
    }
  } catch {
    errors.push("NEXT_PUBLIC_SITE_URL must be a valid absolute URL.");
  }
}

if (!process.env.BLOB_READ_WRITE_TOKEN) {
  warnings.push("BLOB_READ_WRITE_TOKEN is missing; admin image uploads will be unavailable.");
}
if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
  warnings.push("Upstash Redis is not fully configured; rate limits will fall back to per-instance memory and are not production-grade.");
}
if (!process.env.RESEND_API_KEY) {
  warnings.push("RESEND_API_KEY is missing; order and password-reset emails will not be delivered.");
}
const paystackEnabled = process.env.NEXT_PUBLIC_PAYSTACK_ENABLED === "true";
if (paystackEnabled && !process.env.PAYSTACK_SECRET_KEY) {
  errors.push("NEXT_PUBLIC_PAYSTACK_ENABLED is true but PAYSTACK_SECRET_KEY is missing.");
} else if (!paystackEnabled) {
  warnings.push("Card checkout is disabled. Keep NEXT_PUBLIC_PAYSTACK_ENABLED=false until the inventory reservation workflow is production-ready.");
}

if (warnings.length > 0) {
  console.warn("\nProduction environment warnings:\n");
  for (const warning of warnings) console.warn(`- ${warning}`);
}

if (errors.length > 0) {
  console.error("\nProduction environment validation failed:\n");
  for (const error of errors) console.error(`- ${error}`);
  console.error("\nConfigure these values for the Vercel Production environment, then redeploy.\n");
  process.exit(1);
}

console.log("Production environment validation passed.");
