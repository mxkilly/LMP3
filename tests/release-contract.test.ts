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

test("online payment routes remain blocked until reservations exist", async () => {
  const validator = await source("scripts/validate-production-env.mjs");
  const initialize = await source("src/app/api/checkout/paystack/initialize/route.ts");
  assert.match(validator, /NEXT_PUBLIC_PAYSTACK_ENABLED must remain false/);
  assert.match(initialize, /status: 410/);
  assert.doesNotMatch(initialize, /api\.paystack\.co/);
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
