import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const databaseUrl = process.env.PAYMENT_TEST_DATABASE_URL;
const explicitlyConfirmed = process.env.PAYMENT_TEST_DATABASE_CONFIRM === "YES";
const safeTestDatabase = (() => {
  if (!databaseUrl || !explicitlyConfirmed) return false;
  try {
    const parsed = new URL(databaseUrl);
    return /test/i.test(parsed.pathname) && !/prod|production/i.test(`${parsed.hostname}${parsed.pathname}`);
  } catch {
    return false;
  }
})();

test("PostgreSQL: final-unit, coupon and gift-card races have one winner", { skip: !safeTestDatabase }, async () => {
  const db = new PrismaClient({ datasourceUrl: databaseUrl });
  const suffix = randomUUID();
  const categoryId = `payment-test-category-${suffix}`;
  const productId = `payment-test-product-${suffix}`;
  const variantId = `payment-test-variant-${suffix}`;
  const couponId = `payment-test-coupon-${suffix}`;
  const giftCardId = `payment-test-gift-${suffix}`;
  try {
    await db.category.create({ data: { id: categoryId, name: "Payment test", slug: `payment-test-${suffix}` } });
    await db.product.create({ data: { id: productId, name: "Race item", slug: `race-item-${suffix}`, price: 10, categoryId } });
    await db.productVariant.create({ data: { id: variantId, productId, optionKey: "default", stock: 1 } });
    const stockResults = await Promise.all([
      db.productVariant.updateMany({ where: { id: variantId, stock: { gte: 1 } }, data: { stock: { decrement: 1 } } }),
      db.productVariant.updateMany({ where: { id: variantId, stock: { gte: 1 } }, data: { stock: { decrement: 1 } } }),
    ]);
    assert.equal(stockResults.reduce((sum, result) => sum + result.count, 0), 1);
    assert.equal((await db.productVariant.findUniqueOrThrow({ where: { id: variantId } })).stock, 0);

    await db.coupon.create({ data: { id: couponId, code: `RACE-${suffix}`, type: "FIXED", value: 1, maxUses: 1 } });
    const couponResults = await Promise.all([
      db.coupon.updateMany({ where: { id: couponId, usedCount: { lt: 1 } }, data: { usedCount: { increment: 1 } } }),
      db.coupon.updateMany({ where: { id: couponId, usedCount: { lt: 1 } }, data: { usedCount: { increment: 1 } } }),
    ]);
    assert.equal(couponResults.reduce((sum, result) => sum + result.count, 0), 1);

    await db.giftCard.create({ data: { id: giftCardId, code: `GIFT-${suffix}`, initialValue: 10, balance: 10 } });
    const giftResults = await Promise.all([
      db.giftCard.updateMany({ where: { id: giftCardId, balance: { gte: 10 } }, data: { balance: { decrement: 10 } } }),
      db.giftCard.updateMany({ where: { id: giftCardId, balance: { gte: 10 } }, data: { balance: { decrement: 10 } } }),
    ]);
    assert.equal(giftResults.reduce((sum, result) => sum + result.count, 0), 1);
    assert.equal(Number((await db.giftCard.findUniqueOrThrow({ where: { id: giftCardId } })).balance), 0);
  } finally {
    await db.giftCard.deleteMany({ where: { id: giftCardId } });
    await db.coupon.deleteMany({ where: { id: couponId } });
    await db.productVariant.deleteMany({ where: { id: variantId } });
    await db.product.deleteMany({ where: { id: productId } });
    await db.category.deleteMany({ where: { id: categoryId } });
    await db.$disconnect();
  }
});

test("PostgreSQL: expiration and finalization race can claim a reservation once", { skip: !safeTestDatabase }, async () => {
  const db = new PrismaClient({ datasourceUrl: databaseUrl });
  const suffix = randomUUID();
  const orderId = `payment-test-order-${suffix}`;
  try {
    await db.order.create({
      data: {
        id: orderId,
        orderNumber: `PAYMENT-TEST-${suffix}`,
        name: "Test Buyer",
        email: "buyer@example.test",
        phone: "0244000000",
        address: "Test address",
        city: "Accra",
        region: "Greater Accra",
        subtotal: 10,
        total: 10,
        paymentMethod: "paystack",
        deliveryMethod: "pickup",
      },
    });
    const reservation = await db.inventoryReservation.create({ data: { orderId, expiresAt: new Date(Date.now() - 1000) } });
    const claims = await Promise.all([
      db.inventoryReservation.updateMany({ where: { id: reservation.id, status: "ACTIVE" }, data: { status: "EXPIRED", releasedAt: new Date() } }),
      db.inventoryReservation.updateMany({ where: { id: reservation.id, status: "ACTIVE" }, data: { status: "CONSUMED", consumedAt: new Date() } }),
    ]);
    assert.equal(claims.reduce((sum, result) => sum + result.count, 0), 1);

    await db.inventoryReservation.update({ where: { id: reservation.id }, data: { status: "RELEASED" } });
    const activeCreates = await Promise.allSettled([
      db.inventoryReservation.create({ data: { orderId, expiresAt: new Date(Date.now() + 60_000) } }),
      db.inventoryReservation.create({ data: { orderId, expiresAt: new Date(Date.now() + 60_000) } }),
    ]);
    assert.equal(activeCreates.filter((result) => result.status === "fulfilled").length, 1);
    const activeReservation = await db.inventoryReservation.findFirstOrThrow({ where: { orderId, status: "ACTIVE" } });

    const attempt = await db.paymentAttempt.create({
      data: { orderId, reservationId: activeReservation.id, reference: `INIT-${suffix}`, idempotencyKey: `init-${suffix}`, expectedAmountMinor: 1000, expiresAt: activeReservation.expiresAt },
    });
    const initializeClaims = await Promise.all([
      db.paymentAttempt.updateMany({ where: { id: attempt.id, status: "CREATED" }, data: { status: "INITIALIZING" } }),
      db.paymentAttempt.updateMany({ where: { id: attempt.id, status: "CREATED" }, data: { status: "INITIALIZING" } }),
    ]);
    assert.equal(initializeClaims.reduce((sum, result) => sum + result.count, 0), 1);

    const transactionId = "98765432109876543210";
    const providerClaims = await Promise.allSettled([
      db.paymentAttempt.create({ data: { orderId, reservationId: activeReservation.id, reference: `TX-A-${suffix}`, idempotencyKey: `tx-a-${suffix}`, status: "SUCCESS", expectedAmountMinor: 1000, providerTransactionId: transactionId, expiresAt: activeReservation.expiresAt } }),
      db.paymentAttempt.create({ data: { orderId, reservationId: activeReservation.id, reference: `TX-B-${suffix}`, idempotencyKey: `tx-b-${suffix}`, status: "SUCCESS", expectedAmountMinor: 1000, providerTransactionId: transactionId, expiresAt: activeReservation.expiresAt } }),
    ]);
    assert.equal(providerClaims.filter((result) => result.status === "fulfilled").length, 1);

    const webhookClaims = await Promise.allSettled([
      db.paymentWebhookEvent.create({ data: { eventType: "charge.success", eventKey: `event-${suffix}` } }),
      db.paymentWebhookEvent.create({ data: { eventType: "charge.success", eventKey: `event-${suffix}` } }),
    ]);
    assert.equal(webhookClaims.filter((result) => result.status === "fulfilled").length, 1);

    const outboxClaims = await Promise.allSettled([
      db.outboxEvent.create({ data: { orderId, type: "ONLINE_PAYMENT_CONFIRMATION", dedupeKey: `confirmed-${orderId}` } }),
      db.outboxEvent.create({ data: { orderId, type: "ONLINE_PAYMENT_CONFIRMATION", dedupeKey: `confirmed-${orderId}` } }),
    ]);
    assert.equal(outboxClaims.filter((result) => result.status === "fulfilled").length, 1);
  } finally {
    await db.order.deleteMany({ where: { id: orderId } });
    await db.$disconnect();
  }
});

test("PostgreSQL payment integration tests require an explicitly confirmed test database", () => {
  if (databaseUrl && !safeTestDatabase) {
    assert.fail("PAYMENT_TEST_DATABASE_URL was provided but was not an explicitly confirmed, test-named database.");
  }
  assert.ok(true);
});
