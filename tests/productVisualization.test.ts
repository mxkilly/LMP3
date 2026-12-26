import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  DEFAULT_PRODUCT_VISUAL_MODEL,
  productVisualizationCacheIdentity,
  productVisualizationSourceVersion,
  visualizationFeatureStatus,
  visualizationPresentations,
  visualizationRetryable,
} from "../src/lib/productVisualization.ts";

async function source(path: string) {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("AI visualization is off by default and requires both server providers", () => {
  assert.equal(DEFAULT_PRODUCT_VISUAL_MODEL, "gpt-image-2.5-sunburst");
  assert.deepEqual(visualizationFeatureStatus("false", { openAi: true, blob: true }), { enabled: false, available: false });
  assert.deepEqual(visualizationFeatureStatus("true", { openAi: false, blob: true }), { enabled: true, available: false });
  assert.deepEqual(visualizationFeatureStatus("true", { openAi: true, blob: true }), { enabled: true, available: true });
});

test("presentation choices narrow only for clear category metadata", () => {
  assert.deepEqual(visualizationPresentations(["Women", "Dresses"], "occasion"), ["FEMALE"]);
  assert.deepEqual(visualizationPresentations(["Men", "Shirts"], "formal"), ["MALE"]);
  assert.deepEqual(visualizationPresentations(["New Arrivals"], "unisex, streetwear"), ["FEMALE", "MALE"]);
  assert.deepEqual(visualizationPresentations(["Kids"], "girls"), [], "children are outside the synthetic adult-model feature");
});

test("cache identity changes with source, presentation, or model and otherwise remains stable", () => {
  const image = { id: "image-1", url: "https://example.test/one.webp", originalUrl: null, backgroundRemoved: false };
  const version = productVisualizationSourceVersion(image);
  assert.equal(version, productVisualizationSourceVersion({ ...image }));
  assert.notEqual(version, productVisualizationSourceVersion({ ...image, url: "https://example.test/two.webp" }));
  const first = productVisualizationCacheIdentity({ productId: "product-1", sourceImageId: image.id, sourceVersion: version, presentation: "FEMALE", model: "model-a" });
  assert.equal(first, productVisualizationCacheIdentity({ productId: "product-1", sourceImageId: image.id, sourceVersion: version, presentation: "FEMALE", model: "model-a" }));
  assert.notEqual(first, productVisualizationCacheIdentity({ productId: "product-1", sourceImageId: image.id, sourceVersion: version, presentation: "MALE", model: "model-a" }));
});

test("only pending work older than two minutes becomes retryable", () => {
  const now = new Date("2026-11-21T12:10:00.000Z");
  assert.equal(visualizationRetryable("PENDING", new Date("2026-11-21T12:08:30.000Z"), now), false);
  assert.equal(visualizationRetryable("PENDING", new Date("2026-11-21T12:07:59.000Z"), now), true);
  assert.equal(visualizationRetryable("FAILED", new Date("2026-11-21T12:09:59.000Z"), now), true);
  assert.equal(visualizationRetryable("READY", new Date("2026-11-21T10:00:00.000Z"), now), false);
});

test("server generation is ID-only, high-fidelity, bounded, cached, and Blob-backed", async () => {
  const [defaults, adminSettings, server, route, adminRoute, component, env, migration] = await Promise.all([
    source("src/lib/publicSettings.ts"),
    source("src/lib/adminSettings.ts"),
    source("src/lib/productVisualization.server.ts"),
    source("src/app/api/products/[productId]/visualizations/route.ts"),
    source("src/app/api/admin/products/[id]/visualizations/route.ts"),
    source("src/components/products/ProductVisualization.tsx"),
    source(".env.example"),
    source("prisma/migrations/20261121000000_product_discovery_fit/migration.sql"),
  ]);
  assert.match(defaults, /ai_product_visualization_enabled:\s*"false"/);
  assert.match(adminSettings, /ai_product_visualization_enabled/);
  assert.match(server, /getOpenAiClient/);
  assert.match(server, /images\.edit/);
  assert.match(server, /input_fidelity:\s*"high"/);
  assert.match(server, /maxRetries:\s*0/);
  assert.match(server, /90_000/);
  assert.match(server, /put\(/);
  assert.doesNotMatch(server, /NEXT_PUBLIC_OPENAI/);
  assert.match(route, /sourceImageId/);
  assert.doesNotMatch(route, /imageUrl:\s*z\./);
  assert.match(route, /productVisualization\.(?:findUnique|upsert|create)/);
  assert.match(route, /3,\s*60\s*\*\s*60\s*\*\s*1000/);
  assert.match(route, /status:\s*"FAILED",\s*errorCode:\s*"STALE"/);
  assert.match(route, /P2002/);
  assert.match(migration, /CREATE UNIQUE INDEX "ProductVisualization_one_pending_product_model_key"[\s\S]*?WHERE "status" = 'PENDING'/);
  assert.match(adminRoute, /productVisualization\.deleteMany/);
  assert.match(component, /View on AI Model/);
  assert.match(component, /On Female Model/);
  assert.match(component, /On Male Model/);
  assert.match(component, /AI visualization — appearance and garment details may vary\./);
  assert.doesNotMatch(component, /type="file"/);
  assert.equal(env.trimEnd().endsWith('# OPENAI_PRODUCT_VISUAL_MODEL="gpt-image-2.5-sunburst"'), true);
});
