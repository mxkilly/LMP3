const POSTGRES_PROTOCOLS = new Set(["postgres:", "postgresql:"]);

function configured(env, name) {
  const value = env[name]?.trim();
  return value ? value : null;
}

function parsePostgresUrl(name, value, errors) {
  if (!value) {
    errors.push(
      name === "DATABASE_URL"
        ? "DATABASE_URL is missing. Configure the pooled PostgreSQL connection used by the application runtime."
        : "DIRECT_DATABASE_URL is missing. Configure the direct, non-pooled PostgreSQL connection used by Prisma migrations."
    );
    return null;
  }

  try {
    const parsed = new URL(value);
    if (!POSTGRES_PROTOCOLS.has(parsed.protocol) || !parsed.hostname) {
      errors.push(`${name} must be a PostgreSQL URL beginning with postgres:// or postgresql://.`);
      return null;
    }
    return parsed;
  } catch {
    errors.push(`${name} must be a valid PostgreSQL connection URL.`);
    return null;
  }
}

function isNeonHost(hostname) {
  const normalized = hostname.toLowerCase();
  return normalized === "neon.tech" || normalized.endsWith(".neon.tech");
}

function hasPoolerHostname(url) {
  return url.hostname.toLowerCase().includes("-pooler");
}

function hasPoolerMarker(url) {
  return hasPoolerHostname(url)
    || url.searchParams.get("pgbouncer")?.toLowerCase() === "true";
}

function directNeonHostname(hostname) {
  return hostname.toLowerCase().replace(/-pooler(?=\.)/, "");
}

function prismaSchemaName(url) {
  return url.searchParams.get("schema")?.trim() || "public";
}

/**
 * Validate deployment database variables without connecting to either host or
 * exposing either credential. Runtime and migration URLs deliberately remain
 * separate even when they target the same Neon branch/database.
 */
export function validateDatabaseConnectionEnvironment(env = process.env) {
  const errors = [];
  const runtimeValue = configured(env, "DATABASE_URL");
  const directValue = configured(env, "DIRECT_DATABASE_URL");
  const runtimeUrl = parsePostgresUrl("DATABASE_URL", runtimeValue, errors);
  const directUrl = parsePostgresUrl("DIRECT_DATABASE_URL", directValue, errors);

  for (const publicName of ["NEXT_PUBLIC_DATABASE_URL", "NEXT_PUBLIC_DIRECT_DATABASE_URL"]) {
    if (configured(env, publicName)) {
      errors.push(`Remove ${publicName}. Database credentials must remain server-only.`);
    }
  }

  if (!runtimeUrl || !directUrl) return errors;

  if (runtimeUrl.href === directUrl.href) {
    errors.push("DATABASE_URL and DIRECT_DATABASE_URL must not be identical; runtime must stay pooled while migrations use a direct connection.");
  }

  if (hasPoolerMarker(directUrl)) {
    errors.push("DIRECT_DATABASE_URL must use a direct, non-pooled host and must not contain -pooler or pgbouncer=true.");
  }

  const runtimeIsNeon = isNeonHost(runtimeUrl.hostname);
  const directIsNeon = isNeonHost(directUrl.hostname);
  if (runtimeIsNeon && !hasPoolerHostname(runtimeUrl)) {
    errors.push("DATABASE_URL must use the pooled Neon host (the hostname normally contains -pooler). Runtime queries must remain pooled.");
  }
  if (runtimeIsNeon !== directIsNeon) {
    errors.push("DATABASE_URL and DIRECT_DATABASE_URL must target the same database provider.");
  }
  if (runtimeIsNeon && directIsNeon) {
    if (directNeonHostname(runtimeUrl.hostname) !== directNeonHostname(directUrl.hostname)) {
      errors.push("DATABASE_URL and DIRECT_DATABASE_URL must target the same Neon endpoint; only the runtime URL should use -pooler.");
    }
    if (runtimeUrl.pathname !== directUrl.pathname) {
      errors.push("DATABASE_URL and DIRECT_DATABASE_URL must target the same Neon database name.");
    }
    if (prismaSchemaName(runtimeUrl) !== prismaSchemaName(directUrl)) {
      errors.push("DATABASE_URL and DIRECT_DATABASE_URL must target the same Prisma database schema.");
    }
  }

  return errors;
}
