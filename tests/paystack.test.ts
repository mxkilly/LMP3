import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  generatePaystackReference,
  initializePaystackRefund,
  initializePaystackTransaction,
  validatePaystackTransaction,
  verifyPaystackSignature,
  verifyPaystackTransaction,
} from "../src/lib/paystack.ts";

const target = {
  attemptId: "attempt_1",
  orderId: "order_1",
  orderNumber: "LMP-1001",
  reference: "LMP-REFERENCE-1001",
  expectedAmountMinor: 12345,
  currency: "GHS",
};

function transaction(overrides: Record<string, unknown> = {}) {
  return {
    id: "90071992547409931234",
    status: "success",
    reference: target.reference,
    amount: target.expectedAmountMinor,
    currency: "GHS",
    domain: "test",
    channel: "card",
    metadata: { orderId: target.orderId, orderNumber: target.orderNumber, paymentAttemptId: target.attemptId },
    ...overrides,
  };
}

test("Paystack signature verification rejects forged and malformed signatures", () => {
  const body = JSON.stringify({ event: "charge.success" });
  const secret = "sk_test_unit_only";
  const valid = createHmac("sha512", secret).update(body).digest("hex");
  assert.equal(verifyPaystackSignature(body, valid, secret), true);
  assert.equal(verifyPaystackSignature(body, "0".repeat(128), secret), false);
  assert.equal(verifyPaystackSignature(body, "not-hex", secret), false);
});

test("verified card and Ghana Mobile Money transactions match exact order facts", () => {
  assert.equal(validatePaystackTransaction(transaction(), target, "test").ok, true);
  assert.equal(validatePaystackTransaction(transaction({ channel: "mobile_money" }), target, "test").ok, true);
});

test("verification rejects amount, currency, reference, metadata, domain and channel mismatches", () => {
  const cases = [
    transaction({ amount: 12344 }),
    transaction({ currency: "USD" }),
    transaction({ reference: "LMP-WRONG" }),
    transaction({ metadata: { ...transaction().metadata as object, paymentAttemptId: "wrong" } }),
    transaction({ domain: "live" }),
    transaction({ channel: "bank" }),
  ];
  for (const candidate of cases) assert.equal(validatePaystackTransaction(candidate, target, "test").ok, false);
});

test("provider transaction identifiers remain exact strings", () => {
  const result = validatePaystackTransaction(transaction(), target, "test");
  assert.deepEqual(result, { ok: true, transactionId: "90071992547409931234", channel: "card" });
  assert.equal(validatePaystackTransaction(transaction({ id: Number.MAX_SAFE_INTEGER + 1 }), target, "test").ok, false);
});

test("hosted initialization sends only card and mobile_money and accepts no raw card fields", async () => {
  process.env.PAYSTACK_ENVIRONMENT = "test";
  process.env.PAYSTACK_SECRET_KEY = "sk_test_unit_only";
  let requestBody: Record<string, unknown> = {};
  const mockFetch = async (_url: string | URL | Request, init?: RequestInit) => {
    requestBody = JSON.parse(String(init?.body));
    return new Response(JSON.stringify({ status: true, data: { authorization_url: "https://checkout.paystack.com/unit", access_code: "access", reference: target.reference } }), { status: 200, headers: { "content-type": "application/json" } });
  };
  const result = await initializePaystackTransaction({
    email: "buyer@example.test",
    amountMinor: target.expectedAmountMinor,
    reference: target.reference,
    callbackUrl: "https://preview.example.test/checkout/success",
    metadata: { orderId: target.orderId, orderNumber: target.orderNumber, paymentAttemptId: target.attemptId },
  }, mockFetch as typeof fetch);
  assert.equal(result.authorizationUrl, "https://checkout.paystack.com/unit");
  assert.deepEqual(requestBody.channels, ["card", "mobile_money"]);
  assert.equal(requestBody.amount, 12345);
  assert.equal("card" in requestBody, false);
});

test("verification and refund clients are deterministic with mocked HTTP", async () => {
  process.env.PAYSTACK_ENVIRONMENT = "test";
  process.env.PAYSTACK_SECRET_KEY = "sk_test_unit_only";
  const verifyFetch = async () => new Response(JSON.stringify({ status: true, data: transaction() }), { status: 200, headers: { "content-type": "application/json" } });
  assert.equal((await verifyPaystackTransaction(target.reference, verifyFetch as typeof fetch)).status, "success");
  const refundFetch = async () => new Response(JSON.stringify({ status: true, data: { id: "98765432109876543210", status: "pending" } }), { status: 200, headers: { "content-type": "application/json" } });
  assert.deepEqual(await initializePaystackRefund({ reference: target.reference, amountMinor: 12345, note: "test" }, refundFetch as typeof fetch), { providerRefundId: "98765432109876543210", status: "pending" });
});

test("generated payment references are unique and provider-safe", () => {
  const references = new Set(Array.from({ length: 200 }, () => generatePaystackReference()));
  assert.equal(references.size, 200);
  for (const reference of references) assert.match(reference, /^[A-Z0-9-]+$/);
});
