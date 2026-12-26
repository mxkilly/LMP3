import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  PRODUCT_INTERACTION_WEIGHTS,
  calculateStockOpportunity,
  productInteractionExpiry,
  rankDiscoveryProducts,
  type DiscoveryProduct,
} from "../src/lib/productDiscovery.ts";
import {
  cleanupExpiredProductInteractions,
  discoveryIdentityHash,
  isValidDiscoverySessionId,
} from "../src/lib/productDiscovery.server.ts";
import {
  analyticsConsentGranted,
  discoveryRequestHeaders,
  discoverySessionId,
} from "../src/lib/productDiscovery.client.ts";

async function source(path: string) {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

const products: DiscoveryProduct[] = [
  {
    id: "current",
    categoryId: "dresses",
    tags: ["linen", "summer"],
    colors: ["Black"],
    price: 200,
    stock: 4,
    isActive: true,
    isFeatured: false,
    isTrending: false,
    isNew: true,
  },
  {
    id: "strong-match",
    categoryId: "dresses",
    tags: ["linen", "occasion"],
    colors: ["Black"],
    price: 220,
    stock: 3,
    isActive: true,
    isFeatured: true,
    isTrending: false,
    isNew: false,
  },
  {
    id: "history-match",
    categoryId: "tops",
    tags: ["cotton"],
    colors: ["Blue"],
    price: 195,
    stock: 6,
    isActive: true,
    isFeatured: false,
    isTrending: true,
    isNew: false,
  },
  {
    id: "purchased",
    categoryId: "dresses",
    tags: ["linen"],
    colors: ["Black"],
    price: 205,
    stock: 2,
    isActive: true,
    isFeatured: false,
    isTrending: false,
    isNew: false,
  },
  { id: "sold-out", categoryId: "dresses", tags: [], colors: [], price: 180, stock: 0, isActive: true, isFeatured: true, isTrending: true, isNew: true },
  { id: "inactive", categoryId: "dresses", tags: [], colors: [], price: 180, stock: 20, isActive: false, isFeatured: true, isTrending: true, isNew: true },
];

test("product interaction constants preserve the approved signal contract", () => {
  assert.deepEqual(PRODUCT_INTERACTION_WEIGHTS, {
    PRODUCT_VIEW: 1,
    PRODUCT_CLICK: 2,
    SIZE_FINDER: 4,
    SHARE: 4,
    WISHLIST_ADD: 6,
    QUICK_ADD: 7,
    ADD_TO_BAG: 8,
    NOTIFY_ME: 9,
  });
});

test("discovery identities are validated and irreversibly hashed", () => {
  const sessionId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";
  assert.equal(isValidDiscoverySessionId(sessionId), true);
  assert.equal(isValidDiscoverySessionId("not-a-session"), false);
  assert.equal(isValidDiscoverySessionId("f47ac10b-58cc-1372-a567-0e02b2c3d479"), false);

  const hash = discoveryIdentityHash({ sessionId }, "test-secret");
  assert.match(hash, /^[a-f0-9]{64}$/);
  assert.equal(hash.includes(sessionId), false);
  assert.notEqual(hash, discoveryIdentityHash({ userId: "customer-1" }, "test-secret"));
});

test("interaction retention is 90 days for guests and 365 days for authenticated customers", () => {
  const now = new Date("2026-11-21T12:00:00.000Z");
  assert.equal(productInteractionExpiry(now, false).toISOString(), "2027-02-19T12:00:00.000Z");
  assert.equal(productInteractionExpiry(now, true).toISOString(), "2027-11-21T12:00:00.000Z");
});

test("scheduled interaction retention cleanup deletes every expired row at the supplied cutoff", async () => {
  const calls: unknown[] = [];
  const now = new Date("2026-11-21T12:00:00.000Z");
  const result = await cleanupExpiredProductInteractions({
    async deleteMany(args) {
      calls.push(args);
      return { count: 7 };
    },
  }, now);

  assert.equal(result.deleted, 7);
  assert.deepEqual(calls, [{ where: { expiresAt: { lt: now } } }]);
});

test("browser discovery identity is created only after analytics consent", () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
  const uuid = () => "f47ac10b-58cc-4372-a567-0e02b2c3d479";
  assert.equal(analyticsConsentGranted(storage), false);
  assert.equal(discoverySessionId(storage, uuid), null);
  assert.deepEqual(discoveryRequestHeaders(storage, uuid), {});

  storage.setItem("lampsi_analytics_consent", "granted");
  assert.equal(discoverySessionId(storage, uuid), uuid());
  assert.deepEqual(discoveryRequestHeaders(storage, uuid), { "x-lampsi-discovery-session": uuid() });
  assert.equal(analyticsConsentGranted(storage), true);
});

test("recommendations exclude unsafe candidates and balance product context with consented history", () => {
  const ranked = rankDiscoveryProducts({
    anchor: products[0],
    candidates: products,
    interest: {
      categoryScores: { tops: 24 },
      tagScores: { cotton: 18 },
      colorScores: { blue: 12 },
      purchasedProductIds: ["purchased"],
    },
  });

  assert.deepEqual(ranked.map((item) => item.product.id), ["history-match", "strong-match", "purchased"]);
  assert.ok(ranked[0].score > ranked[1].score, "consented history may outrank the anchor-category fallback");
  assert.ok(ranked[1].score > ranked[2].score, "a prior purchase receives the approved penalty");
  assert.equal(ranked.some((item) => item.product.id === "current"), false);
  assert.equal(ranked.some((item) => item.product.id === "sold-out"), false);
  assert.equal(ranked.some((item) => item.product.id === "inactive"), false);
});

test("stock opportunities use placed units and deterministic priority thresholds", () => {
  const soldOut = calculateStockOpportunity({
    stock: 0,
    views: 20,
    clicks: 4,
    wishlistAdds: 2,
    currentWishlistCount: 3,
    notifyMe: 1,
    stockNotificationCount: 4,
    quickAdds: 1,
    addToBags: 2,
    shares: 1,
    sizeFinderUses: 1,
    placedOrderUnits: 1,
    recentDemandPoints: 10,
    priorDemandPoints: 8,
  });
  assert.equal(soldOut.demandPoints, 125);
  assert.equal(soldOut.placedOrderConversionPercent, 5);
  assert.equal(soldOut.priority, "HIGH");
  assert.equal(soldOut.score, 187.5);

  const trending = calculateStockOpportunity({
    stock: 14,
    views: 12,
    clicks: 0,
    wishlistAdds: 0,
    currentWishlistCount: 0,
    notifyMe: 0,
    stockNotificationCount: 0,
    quickAdds: 0,
    addToBags: 0,
    shares: 0,
    sizeFinderUses: 0,
    placedOrderUnits: 2,
    recentDemandPoints: 10,
    priorDemandPoints: 8,
  });
  assert.equal(trending.trendPercent, 25);
  assert.equal(trending.priority, "MEDIUM");
  assert.equal(trending.placedOrderConversionPercent, 16.7);
});

test("the additive schema and route enforce daily dedupe without raw network identifiers", async () => {
  const [schema, migration, route, retentionCron] = await Promise.all([
    source("prisma/schema.prisma"),
    source("prisma/migrations/20261121000000_product_discovery_fit/migration.sql"),
    source("src/app/api/analytics/product-interaction/route.ts"),
    source("src/app/api/cron/ai-retention/route.ts"),
  ]);

  for (const model of ["ProductInteraction", "ProductSizeMeasurement", "ProductVisualization"]) {
    assert.match(schema, new RegExp(`model ${model}\\s*\\{`));
    assert.match(migration, new RegExp(`CREATE TABLE \\\"${model}\\\"`));
  }
  assert.match(schema, /@@unique\(\[productId, identityHash, eventType, day\]\)/);
  assert.doesNotMatch(schema, /ProductInteraction[\s\S]*?\bip(?:Address)?\s+String/i);
  assert.match(route, /upsert\s*\(/);
  assert.match(route, /productId_identityHash_eventType_day/);
  assert.doesNotMatch(route, /weight:\s*\{\s*increment:/);
  assert.match(retentionCron, /cleanupExpiredProductInteractions/);
});

test("the product route personalizes only from a consent-signalling session and safe candidates", async () => {
  const route = await source("src/app/api/products/[productId]/route.ts");
  assert.match(route, /x-lampsi-discovery-session/);
  assert.match(route, /isValidDiscoverySessionId/);
  assert.match(route, /rankDiscoveryProducts/);
  assert.match(route, /60\s*\*\s*24\s*\*\s*60\s*\*\s*60/);
  assert.match(route, /variants:\s*\{\s*some:\s*\{\s*isActive:\s*true,\s*stock:\s*\{\s*gt:\s*0/);
  assert.match(route, /status:\s*\{\s*not:\s*"CANCELLED"/);
  assert.match(route, /paymentStatus:\s*\{\s*not:\s*"REFUNDED"/);
});

test("Admin analytics exposes advisory stock opportunities from authoritative placed units", async () => {
  const [route, page] = await Promise.all([
    source("src/app/api/admin/analytics/route.ts"),
    source("src/app/admin/analytics/page.tsx"),
  ]);
  assert.match(route, /calculateStockOpportunity/);
  assert.match(route, /productInteraction\.(?:groupBy|findMany)/);
  assert.match(route, /currentWishlistCount/);
  assert.match(route, /stockNotificationCount/);
  assert.match(route, /status:\s*\{\s*not:\s*"CANCELLED"/);
  assert.match(route, /paymentStatus:\s*\{\s*not:\s*"REFUNDED"/);
  assert.match(route, /stockOpportunities/);
  assert.match(page, /Stock Opportunities/);
  assert.match(page, /Placed-order conversion/);
  assert.match(page, /Advisory only/);
});
