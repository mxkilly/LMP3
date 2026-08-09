import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function source(path: string): Promise<string> {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("migration is additive and includes the active-reservation partial unique index", async () => {
  const migration = await source("prisma/migrations/20260808000000_paystack_reservations/migration.sql");
  assert.doesNotMatch(migration, /DROP TABLE|TRUNCATE|DELETE FROM|UPDATE "Order"/i);
  assert.match(migration, /ADD COLUMN "checkoutIdempotencyKey" TEXT/);
  assert.match(migration, /WHERE "status" = 'ACTIVE'/);
  assert.match(migration, /DECIMAL\(12,2\)/);
  assert.match(migration, /providerTransactionId" TEXT/);
  assert.match(migration, /DROP CONSTRAINT IF EXISTS "Order_paymentStatus_allowed"/);
  assert.match(migration, /'REFUND_PENDING'.*'REFUNDED'.*'REVERSED'/s);
});

test("checkout reserves exact variants and atomically claims coupon and gift-card capacity", async () => {
  const checkout = await source("src/app/api/checkout/route.ts");
  assert.match(checkout, /stock: \{ gte: quantity \}/);
  assert.match(checkout, /stock: \{ decrement: quantity \}/);
  assert.match(checkout, /usedCount: \{ lt: coupon\.maxUses \}/);
  assert.match(checkout, /balance: \{ gte: giftCardAmount \}/);
  assert.match(checkout, /expectedAmountMinor: toMinorUnits\(total\)/);
  assert.match(checkout, /checkoutFingerprint/);
});

test("success consumes a reservation without deducting inventory twice", async () => {
  const lifecycle = await source("src/lib/paymentLifecycle.ts");
  const finalization = lifecycle.slice(lifecycle.indexOf("export async function finalizeVerifiedPaystackPayment"), lifecycle.indexOf("export async function expirePaymentReservations"));
  assert.match(finalization, /status: "CONSUMED"/);
  assert.doesNotMatch(finalization, /stock: \{ decrement:/);
  assert.match(finalization, /providerTransactionId/);
  assert.match(finalization, /online-payment-confirmed:/);
});

test("release, expiration and late success use atomic state claims", async () => {
  const lifecycle = await source("src/lib/paymentLifecycle.ts");
  assert.match(lifecycle, /where: \{ id: reservation\.id, status: reservation\.status \}/);
  assert.match(lifecycle, /stock: \{ increment: item\.quantity \}/);
  assert.match(lifecycle, /PAYMENT_REACQUIRE_UNAVAILABLE/);
  assert.match(lifecycle, /late-payment:/);
  assert.match(lifecycle, /paymentStatus: "REFUND_PENDING"/);
});

test("webhooks authenticate raw bodies, persist deduplication and verify server-side", async () => {
  const webhook = await source("src/app/api/checkout/paystack/webhook/route.ts");
  assert.match(webhook, /const rawBody = await req\.text\(\)/);
  assert.match(webhook, /x-paystack-signature/);
  assert.match(webhook, /hashPaystackEvent\(rawBody\)/);
  assert.match(webhook, /verifyPaystackTransaction\(reference\)/);
  assert.match(webhook, /provider_eventKey/);
});

test("browser callback performs authenticated server verification and cannot set paid directly", async () => {
  const [page, verify] = await Promise.all([
    source("src/app/(store)/checkout/success/page.tsx"),
    source("src/app/api/checkout/paystack/verify/route.ts"),
  ]);
  assert.match(page, /\/api\/checkout\/paystack\/verify/);
  assert.match(verify, /verifyOrderAccessToken/);
  assert.match(verify, /verifyPaystackTransaction/);
  assert.doesNotMatch(page, /paymentStatus:\s*"PAID"/);
});

test("paid cancellation enters refund pending rather than immediately refunded", async () => {
  const [lifecycle, admin] = await Promise.all([
    source("src/lib/orderLifecycle.ts"),
    source("src/app/api/admin/orders/route.ts"),
  ]);
  assert.match(lifecycle, /status: "REQUESTED"/);
  assert.match(admin, /refundRequired \? "REFUND_PENDING"/);
});
