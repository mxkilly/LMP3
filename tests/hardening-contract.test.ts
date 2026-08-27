import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function source(path: string): Promise<string> {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("checkout exposes only pay on delivery and records optional WhatsApp consent", async () => {
  const [page, route, schema, migration] = await Promise.all([
    source("src/app/(store)/checkout/page.tsx"),
    source("src/app/api/checkout/route.ts"),
    source("prisma/schema.prisma"),
    source("prisma/migrations/20260805000000_commerce_hardening/migration.sql"),
  ]);
  assert.match(page, /id: "cash", label: "Pay on Delivery"/);
  assert.doesNotMatch(page, /Card payments are processed by Paystack/);
  assert.match(page, /whatsappUpdatesOptIn/);
  assert.match(route, /paymentMethod: z\.literal\("cash"\)/);
  assert.match(route, /whatsappUpdatesOptIn: data\.whatsappUpdatesOptIn/);
  assert.match(schema, /whatsappUpdatesOptIn\s+Boolean\s+@default\(false\)/);
  assert.match(migration, /ADD COLUMN "whatsappUpdatesOptIn" BOOLEAN NOT NULL DEFAULT false/);
});

test("cancellation restoration is an atomic one-time claim and exact-variant restock", async () => {
  const lifecycle = await source("src/lib/orderLifecycle.ts");
  assert.match(lifecycle, /where: \{ id: order\.id, stockRestoredAt: null \}/);
  assert.match(lifecycle, /stock: \{ increment: item\.quantity \}/);
  assert.match(lifecycle, /item\.variantId/);
  assert.match(lifecycle, /type: "REFUND"/);
});

test("back-in-stock delivery claims prevent concurrent duplicate sends", async () => {
  const notifications = await source("src/lib/stockNotifications.ts");
  assert.match(notifications, /processingAt/);
  assert.match(notifications, /sentAt: null/);
  assert.match(notifications, /claimed\.count !== 1/);
  assert.match(notifications, /variantId/);
});

test("category pagination aborts stale requests and resets between categories", async () => {
  const [page, listing] = await Promise.all([
    source("src/app/(store)/category/[slug]/page.tsx"),
    source("src/components/products/CatalogListing.tsx"),
  ]);
  assert.match(listing, /new AbortController\(\)/);
  assert.match(listing, /setProducts\(\[\]\)/);
  assert.match(listing, /return \(\) => controller\.abort\(\)/);
  assert.match(page, /\[slug, subcategory\]/);
});

test("customer-facing contact pages use settings instead of legacy placeholder contacts", async () => {
  const files = await Promise.all([
    source("src/app/(store)/contact/page.tsx"),
    source("src/app/(store)/privacy-policy/page.tsx"),
    source("src/app/(store)/refund-cancellation-policy/page.tsx"),
    source("src/components/legal/LegalPolicyPage.tsx"),
    source("src/lib/legalPolicies.ts"),
    source("src/components/layout/SupportWidget.tsx"),
  ]);
  const combined = files.join("\n");
  assert.doesNotMatch(combined, /hello@lampsi\.com/i);
  assert.doesNotMatch(combined, /\+233 24 400 0000/);
  assert.match(combined, /contact_email|contact_phone|contact_whatsapp/);
});

test("customer registration renders an accessible two-panel form without the broken clipped overlay", async () => {
  const page = await source("src/app/(store)/auth/login/page.tsx");
  assert.match(page, /md:grid-cols-2/);
  assert.match(page, /Create account/);
  assert.match(page, /Confirm password/);
  assert.doesNotMatch(page, /clip-path|polygon\(/i);
});

test("category heroes use committed local assets and never expose image alt text as a heading", async () => {
  const page = await source("src/app/(store)/category/[slug]/page.tsx");
  assert.match(page, /heroImg: "\/categories\/women\.svg"/);
  assert.match(page, /alt=""/);
  assert.match(page, /onError=\{\(\) => setHeroFailed\(true\)\}/);
});

test("admin settings prevent enabling integrations before their environment is configured", async () => {
  const [route, validation] = await Promise.all([
    source("src/app/api/admin/settings/route.ts"),
    source("src/lib/adminSettings.ts"),
  ]);
  assert.match(route, /prepareAdminSettingsWrite/);
  assert.match(validation, /WHATSAPP_OPT_IN_TEMPLATE_NAME/);
  assert.match(validation, /WHATSAPP_DROP_TEMPLATE_NAME/);
  assert.match(validation, /NEXT_PUBLIC_TAWK_PROPERTY_ID/);
  assert.match(validation, /status: 409/);
});

test("local rate-limit fallback is periodically bounded", async () => {
  const limiter = await source("src/lib/rateLimit.ts");
  assert.match(limiter, /localStore\.size > 5_000/);
  assert.match(limiter, /localStore\.delete\(storedKey\)/);
});

test("public and private storefront routes have appropriate canonical or no-index metadata", async () => {
  const [root, shop, search, cart, wishlist, tracking] = await Promise.all([
    source("src/app/layout.tsx"),
    source("src/app/(store)/shop/layout.tsx"),
    source("src/app/(store)/search/layout.tsx"),
    source("src/app/(store)/cart/layout.tsx"),
    source("src/app/(store)/wishlist/layout.tsx"),
    source("src/app/(store)/track/layout.tsx"),
  ]);
  assert.doesNotMatch(root, /alternates:\s*\{ canonical: "\/" \}/);
  assert.match(shop, /alternates:\s*\{ canonical: "\/shop" \}/);
  for (const privateMetadata of [search, cart, wishlist, tracking]) {
    assert.match(privateMetadata, /index: false/);
  }
});
