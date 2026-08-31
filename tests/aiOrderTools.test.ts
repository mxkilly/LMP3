import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  aiOrderStatusInputSchema,
  createAiOrderStatusTool,
  type AiOrderReader,
  type AiOrderRecord,
} from "../src/lib/ai/orderSupport.ts";
import { createOrderAccessToken, verifyOrderAccessToken } from "../src/lib/orderAccess.ts";

const ORDER_A = "LMP-ORDER-A1";
const ORDER_B = "LMP-ORDER-B2";

function orderRecord(overrides: Partial<AiOrderRecord> = {}): AiOrderRecord {
  return {
    orderNumber: ORDER_A,
    userId: "customer-a",
    status: "SHIPPED",
    trackingNumber: "TRACK-100",
    createdAt: new Date("2026-08-20T09:00:00.000Z"),
    updatedAt: new Date("2026-08-22T14:00:00.000Z"),
    statusEvents: [
      { toStatus: "CONFIRMED", createdAt: new Date("2026-08-20T10:00:00.000Z") },
      { toStatus: "SHIPPED", createdAt: new Date("2026-08-22T14:00:00.000Z") },
    ],
    ...overrides,
  };
}

test("the model-visible order arguments cannot supply identity or authorization", () => {
  assert.equal(aiOrderStatusInputSchema.safeParse({ orderNumber: ORDER_A }).success, true);
  for (const forbidden of [
    "userId", "email", "accessToken", "token", "status", "paymentStatus", "trackingNumber", "adminOverride",
  ]) {
    assert.equal(
      aiOrderStatusInputSchema.safeParse({ orderNumber: ORDER_A, [forbidden]: "attacker-controlled" }).success,
      false,
      `${forbidden} must not be accepted as a model tool argument`
    );
  }
});

test("authenticated lookup carries the session user id into the owned-order query", async () => {
  const calls: unknown[] = [];
  const reader: AiOrderReader = {
    async findAuthorizedOrder(query) {
      calls.push(query);
      return query.kind === "customer" && query.userId === "customer-a" ? orderRecord() : null;
    },
  };
  const getOrderStatus = createAiOrderStatusTool({
    authorization: { kind: "customer", userId: "customer-a" },
    reader,
    verifyGuestAccess: () => false,
  });

  const result = await getOrderStatus({ orderNumber: ORDER_A });
  assert.deepEqual(calls, [{ kind: "customer", orderNumber: ORDER_A, userId: "customer-a" }]);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual(Object.keys(result.data).sort(), [
    "confirmedAt", "deliveredAt", "lastUpdatedAt", "links", "orderNumber", "placedAt", "shippedAt", "status", "trackingNumber",
  ]);
  assert.equal(result.data.confirmedAt, "2026-08-20T10:00:00.000Z");
  assert.equal(result.data.shippedAt, "2026-08-22T14:00:00.000Z");
  assert.equal(result.data.deliveredAt, null);
  assert.equal(result.data.links.accountOrder, `/account/orders/${ORDER_A}`);
  assert.equal(Object.hasOwn(result.data, "name"), false);
  assert.equal(Object.hasOwn(result.data, "userId"), false);
  assert.equal(Object.hasOwn(result.data, "address"), false);
  assert.equal(Object.hasOwn(result.data, "paymentStatus"), false);
});

test("a different authenticated customer gets the same non-enumerating result as a missing order", async () => {
  const calls: unknown[] = [];
  const privateOrder = orderRecord({
    userId: "customer-a",
    trackingNumber: "PRIVATE-TRACKING-NUMBER",
  });
  const reader: AiOrderReader = {
    async findAuthorizedOrder(query) {
      calls.push(query);
      // Deliberately simulate an incorrectly relaxed adapter. The tool boundary
      // must still refuse an order whose returned owner does not match.
      return privateOrder;
    },
  };
  const getOrderStatus = createAiOrderStatusTool({
    authorization: { kind: "customer", userId: "customer-b" },
    reader,
    verifyGuestAccess: () => false,
  });

  const result = await getOrderStatus({ orderNumber: ORDER_A });
  assert.deepEqual(calls, [{ kind: "customer", orderNumber: ORDER_A, userId: "customer-b" }]);
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.error.code, "ORDER_UNAVAILABLE");
  assert.doesNotMatch(result.error.message, /exists|another customer|customer name|address|phone/i);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE-TRACKING-NUMBER|customer-a/);
});

test("a mismatched order returned by an adapter is rejected before any data reaches the model", async () => {
  const getOrderStatus = createAiOrderStatusTool({
    authorization: { kind: "customer", userId: "customer-a" },
    reader: { async findAuthorizedOrder() { return orderRecord({ orderNumber: ORDER_B }); } },
    verifyGuestAccess: () => false,
  });

  const result = await getOrderStatus({ orderNumber: ORDER_A });
  assert.equal(result.ok, false);
  assert.doesNotMatch(JSON.stringify(result), new RegExp(`${ORDER_B}|TRACK-100`));
});

test("guest access requires the exact order number and a valid signed grant before querying", async () => {
  let reads = 0;
  const verified: Array<[string, string]> = [];
  const reader: AiOrderReader = {
    async findAuthorizedOrder(query) {
      reads += 1;
      return query.kind === "guest" && query.orderNumber === ORDER_A ? orderRecord() : null;
    },
  };
  const getOrderStatus = createAiOrderStatusTool({
    authorization: { kind: "guest", orderNumber: ORDER_A, accessToken: "signed-grant" },
    reader,
    verifyGuestAccess(orderNumber, token) {
      verified.push([orderNumber, token]);
      return orderNumber === ORDER_A && token === "signed-grant";
    },
  });

  const crossOrder = await getOrderStatus({ orderNumber: ORDER_B });
  assert.equal(crossOrder.ok, false);
  assert.equal(reads, 0);
  assert.deepEqual(verified, [], "a cross-order grant must be rejected before token verification or database access");

  const allowed = await getOrderStatus({ orderNumber: ORDER_A });
  assert.equal(allowed.ok, true);
  assert.equal(reads, 1);
  assert.deepEqual(verified, [[ORDER_A, "signed-grant"]]);
  if (allowed.ok) assert.equal(allowed.data.links.accountOrder, null);
});

test("invalid guest tokens fail before database access", async () => {
  let reads = 0;
  const getOrderStatus = createAiOrderStatusTool({
    authorization: { kind: "guest", orderNumber: ORDER_A, accessToken: "invalid" },
    reader: { async findAuthorizedOrder() { reads += 1; return orderRecord(); } },
    verifyGuestAccess: () => false,
  });

  const result = await getOrderStatus({ orderNumber: ORDER_A });
  assert.equal(result.ok, false);
  assert.equal(reads, 0);
  if (!result.ok) assert.equal(result.error.code, "ORDER_UNAVAILABLE");
});

test("a signed guest grant cannot be replayed for a different order reference", async () => {
  const previousSecret = process.env.AUTH_SECRET;
  process.env.AUTH_SECRET = "test-only-order-authorization-secret-at-least-32-characters";
  try {
    const tokenForA = createOrderAccessToken(ORDER_A);
    assert.equal(verifyOrderAccessToken(ORDER_A, tokenForA), true);
    assert.equal(verifyOrderAccessToken(ORDER_B, tokenForA), false);

    let reads = 0;
    const getOrderStatus = createAiOrderStatusTool({
      authorization: { kind: "guest", orderNumber: ORDER_B, accessToken: tokenForA },
      reader: { async findAuthorizedOrder() { reads += 1; return orderRecord({ orderNumber: ORDER_B }); } },
      verifyGuestAccess: verifyOrderAccessToken,
    });
    const result = await getOrderStatus({ orderNumber: ORDER_B });
    assert.equal(result.ok, false);
    assert.equal(reads, 0, "a grant signed for another order must fail before database access");
    assert.doesNotMatch(JSON.stringify(result), new RegExp(`${ORDER_A}|${ORDER_B}|TRACK-100`));
  } finally {
    if (previousSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = previousSecret;
  }
});

test("a guessed order number without signed guest access never reaches the order reader", async () => {
  let reads = 0;
  const getOrderStatus = createAiOrderStatusTool({
    authorization: null,
    reader: { async findAuthorizedOrder() { reads += 1; return orderRecord(); } },
    verifyGuestAccess: () => true,
  });

  const result = await getOrderStatus({ orderNumber: ORDER_A });
  assert.equal(result.ok, false);
  assert.equal(reads, 0);
  if (!result.ok) assert.equal(result.error.code, "ORDER_ACCESS_REQUIRED");
  assert.doesNotMatch(JSON.stringify(result), /TRACK-100|customer-a/);
});

test("order-service failures remain generic and do not break the assistant", async () => {
  const getOrderStatus = createAiOrderStatusTool({
    authorization: { kind: "customer", userId: "customer-a" },
    reader: { async findAuthorizedOrder() { throw new Error("database connection contained sensitive diagnostics"); } },
    verifyGuestAccess: () => false,
  });

  const result = await getOrderStatus({ orderNumber: ORDER_A });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.error.code, "ORDER_UNAVAILABLE");
    assert.doesNotMatch(result.error.message, /database|connection|diagnostic/i);
  }
});

test("the production order adapter is allowlisted and read-only", async () => {
  const source = await readFile(new URL("../src/lib/ai/orderTools.ts", import.meta.url), "utf8");
  assert.match(source, /where: \{ orderNumber: query\.orderNumber, userId: query\.userId \}/);
  assert.match(source, /userId: true/);
  assert.match(source, /verifyGuestAccess: verifyOrderAccessToken/);
  assert.match(source, /select: orderStatusSelect/);
  assert.doesNotMatch(source, /\.order\.(?:update|updateMany|create|delete|deleteMany|upsert)\s*\(/);
  assert.doesNotMatch(source, /paymentStatus|paymentMethod|name: true|email: true|phone: true|address: true|total: true/);
});
