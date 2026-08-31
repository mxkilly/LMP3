import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { validateDatabaseConnectionEnvironment } from "../scripts/database-connection-env.mjs";

const execFileAsync = promisify(execFile);

async function source(path: string): Promise<string> {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

const pooledUrl = "postgresql://runtime:secret@ep-lampsi-pooler.us-east-2.aws.neon.tech/lampsi?sslmode=require";
const directUrl = "postgresql://migrator:secret@ep-lampsi.us-east-2.aws.neon.tech/lampsi?sslmode=require";

test("valid Neon deployment connections keep runtime pooled and migrations direct", () => {
  assert.deepEqual(validateDatabaseConnectionEnvironment({
    DATABASE_URL: pooledUrl,
    DIRECT_DATABASE_URL: directUrl,
  }), []);
});

test("deployment validation requires a distinct direct non-pooled migration URL", () => {
  const missing = validateDatabaseConnectionEnvironment({ DATABASE_URL: pooledUrl });
  assert.ok(missing.some((error) => error.includes("DIRECT_DATABASE_URL is missing")));

  const pooledDirect = validateDatabaseConnectionEnvironment({
    DATABASE_URL: pooledUrl,
    DIRECT_DATABASE_URL: pooledUrl,
  });
  assert.ok(pooledDirect.some((error) => error.includes("must not be identical")));
  assert.ok(pooledDirect.some((error) => error.includes("must use a direct, non-pooled host")));

  const directRuntimeWithCompatibilityFlag = validateDatabaseConnectionEnvironment({
    DATABASE_URL: `${directUrl}&pgbouncer=true`,
    DIRECT_DATABASE_URL: directUrl,
  });
  assert.ok(directRuntimeWithCompatibilityFlag.some((error) => error.includes("DATABASE_URL must use the pooled Neon host")));
});

test("deployment validation enforces the matching Neon endpoint and server-only variable names", () => {
  const errors = validateDatabaseConnectionEnvironment({
    DATABASE_URL: pooledUrl,
    DIRECT_DATABASE_URL: "postgresql://migrator:secret@ep-other.us-east-2.aws.neon.tech/other?sslmode=require",
    NEXT_PUBLIC_DATABASE_URL: pooledUrl,
    NEXT_PUBLIC_DIRECT_DATABASE_URL: directUrl,
  });
  assert.ok(errors.some((error) => error.includes("must target the same Neon endpoint")));
  assert.ok(errors.some((error) => error.includes("must target the same Neon database name")));
  assert.equal(errors.filter((error) => error.includes("Database credentials must remain server-only")).length, 2);
  assert.ok(errors.every((error) => !error.includes("secret")));

  const schemaMismatch = validateDatabaseConnectionEnvironment({
    DATABASE_URL: `${pooledUrl}&schema=public`,
    DIRECT_DATABASE_URL: `${directUrl}&schema=private`,
  });
  assert.ok(schemaMismatch.some((error) => error.includes("must target the same Prisma database schema")));
});

test("production environment validation accepts the same pooled/direct pattern in Preview and Production", async () => {
  const validator = fileURLToPath(new URL("../scripts/validate-production-env.mjs", import.meta.url));
  const baseEnvironment = {
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    DATABASE_URL: pooledUrl,
    DIRECT_DATABASE_URL: directUrl,
    AUTH_SECRET: "a".repeat(48),
    ADMIN_SETUP_TOKEN: "b".repeat(48),
    NEXT_PUBLIC_SITE_URL: "https://shop.example.com",
    NEXT_PUBLIC_PAYSTACK_ENABLED: "false",
  };

  for (const vercelEnvironment of ["preview", "production"]) {
    const result = await execFileAsync(process.execPath, [validator], {
      env: { ...baseEnvironment, VERCEL_ENV: vercelEnvironment },
    });
    assert.match(result.stdout, /Deployment environment validation passed/);
  }
});

test("the prisma deploy preflight executes without a network call and fails closed without the direct URL", async () => {
  const validator = fileURLToPath(new URL("../scripts/validate-database-connections.mjs", import.meta.url));
  const inheritedRuntime = {
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    DATABASE_URL: pooledUrl,
  };
  const valid = await execFileAsync(process.execPath, [validator], {
    env: { ...inheritedRuntime, DIRECT_DATABASE_URL: directUrl },
  });
  assert.match(valid.stdout, /runtime is pooled and Prisma migrations use the direct URL/);

  await assert.rejects(
    execFileAsync(process.execPath, [validator], { env: inheritedRuntime }),
    (error: unknown) => {
      const result = error as { code?: number; stdout?: string; stderr?: string };
      assert.equal(result.code, 1);
      assert.match(`${result.stdout ?? ""}${result.stderr ?? ""}`, /DIRECT_DATABASE_URL is missing/);
      return true;
    }
  );
});

test("production schema generation preserves pooled runtime wiring and adds the migration-only direct URL", async (context) => {
  const temporaryRoot = await mkdtemp(path.join(tmpdir(), "lampsi-prisma-connections-"));
  context.after(() => rm(temporaryRoot, { recursive: true, force: true }));
  const temporaryPrismaDirectory = path.join(temporaryRoot, "prisma");
  await mkdir(temporaryPrismaDirectory);
  await copyFile(
    fileURLToPath(new URL("../prisma/schema.prisma", import.meta.url)),
    path.join(temporaryPrismaDirectory, "schema.prisma")
  );
  await execFileAsync(process.execPath, [
    fileURLToPath(new URL("../scripts/prepare-production-schema.mjs", import.meta.url)),
  ], { cwd: temporaryRoot });
  const productionSchema = await readFile(path.join(temporaryPrismaDirectory, "schema.production.prisma"), "utf8");

  assert.match(productionSchema, /provider\s*=\s*"postgresql"/);
  assert.match(productionSchema, /url\s*=\s*env\("DATABASE_URL"\)/);
  assert.match(productionSchema, /directUrl\s*=\s*env\("DIRECT_DATABASE_URL"\)/);
  assert.doesNotMatch(productionSchema, /url\s*=\s*env\("DIRECT_DATABASE_URL"\)/);
});

test("Prisma 6 config and deploy script select the direct URL without replacing runtime DATABASE_URL", async () => {
  const [config, packageJsonSource, schema, generator, envExample, productionValidator] = await Promise.all([
    source("prisma.config.ts"),
    source("package.json"),
    source("prisma/schema.prisma"),
    source("scripts/prepare-production-schema.mjs"),
    source(".env.example"),
    source("scripts/validate-production-env.mjs"),
  ]);
  const packageJson = JSON.parse(packageJsonSource) as { scripts: Record<string, string> };

  assert.match(config, /databaseUrl = process\.env\.DATABASE_URL/);
  assert.match(config, /url:\s*databaseUrl/);
  assert.match(config, /directUrl:\s*directDatabaseUrl/);
  assert.match(config, /process\.env\.DIRECT_DATABASE_URL/);
  assert.match(config, /engine:\s*"classic"/);
  assert.match(packageJson.scripts["prisma:deploy"], /^npm run prisma:validate:connections &&/);
  assert.match(packageJson.scripts["prisma:deploy"], /prisma migrate deploy --schema prisma\/schema\.production\.prisma$/);
  assert.match(schema, /url\s*=\s*env\("DATABASE_URL"\)/);
  assert.doesNotMatch(schema, /DIRECT_DATABASE_URL/);
  assert.match(generator, /provider\s*=\s*"postgresql"/);
  assert.match(generator, /directUrl = env\("DIRECT_DATABASE_URL"\)/);
  assert.match(envExample, /DATABASE_URL=.*-pooler/);
  assert.match(envExample, /DIRECT_DATABASE_URL=.*EP-ENDPOINT\.REGION/);
  assert.match(productionValidator, /validateDatabaseConnectionEnvironment/);
  assert.doesNotMatch(envExample, /NEXT_PUBLIC_(?:DIRECT_)?DATABASE_URL=/);
});
