import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function source(path: string): Promise<string> {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("database migration keeps exact money, exact variants, and one pending customer request", async () => {
  const migration = await source("prisma/migrations/20260805000000_commerce_hardening/migration.sql");
  assert.match(migration, /ALTER TABLE "Order" ALTER COLUMN "total" TYPE DECIMAL\(12,2\)/);
  assert.match(migration, /ALTER TABLE "OrderItem" ADD COLUMN "variantId" TEXT/);
  assert.match(migration, /CREATE UNIQUE INDEX "ProductVariant_productId_optionKey_key"/);
  assert.match(migration, /CREATE UNIQUE INDEX "ProductVariant_sku_key"/);
  assert.match(migration, /CREATE UNIQUE INDEX "OrderRequest_orderId_type_pending_key"[\s\S]*WHERE "status" = 'PENDING'/);
});

test("checkout uses atomic coupon and gift-card claims", async () => {
  const checkout = await source("src/app/api/checkout/route.ts");
  assert.match(checkout, /usedCount:\s*\{\s*lt:\s*coupon\.maxUses\s*\}/);
  assert.match(checkout, /balance:\s*\{\s*gte:\s*giftCardAmount\s*\}/);
  assert.match(checkout, /variantId:\s*variant\.id/);
});

test("production online payments stay disabled while Preview uses hosted Paystack", async () => {
  const [validator, initialize, client] = await Promise.all([
    source("scripts/validate-production-env.mjs"),
    source("src/app/api/checkout/paystack/initialize/route.ts"),
    source("src/lib/paystack.ts"),
  ]);
  assert.match(validator, /must remain false in Production/);
  assert.match(validator, /PAYSTACK_ENVIRONMENT=test/);
  assert.match(initialize, /initializePaystackTransaction/);
  assert.match(client, /channels: \[\.\.\.PAYSTACK_ALLOWED_CHANNELS\]/);
  assert.doesNotMatch(initialize, /status: 410/);
});

test("SEO routes and canonical-host proxy are present", async () => {
  const [sitemap, robots, proxy] = await Promise.all([
    source("src/app/sitemap.ts"),
    source("src/app/robots.ts"),
    source("src/proxy.ts"),
  ]);
  assert.match(sitemap, /MetadataRoute\.Sitemap/);
  assert.match(robots, /sitemap:\s*`\$\{base\}\/sitemap\.xml`/);
  assert.match(proxy, /\.vercel\.app/);
  assert.match(proxy, /NextResponse\.redirect\(destination, 308\)/);
});
