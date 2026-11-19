import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFile } from "node:fs/promises";

async function webhookModule() {
  const module = await import("../src/lib/whatsappWebhook.ts").catch(() => null);
  assert.ok(module, "WhatsApp webhook verification module must exist");
  return module;
}

const rawStatusPayload = JSON.stringify({
  object: "whatsapp_business_account",
  entry: [{
    id: "waba-fake",
    changes: [{
      field: "messages",
      value: {
        messaging_product: "whatsapp",
        statuses: [
          { id: "wamid.sent", status: "sent", timestamp: "1796083200" },
          { id: "wamid.delivered", status: "delivered", timestamp: "1796083201" },
          { id: "wamid.read", status: "read", timestamp: "1796083202" },
          { id: "wamid.failed", status: "failed", timestamp: "1796083203", errors: [{ code: 131026, title: "Message undeliverable", error_data: { details: "Recipient unavailable" } }] },
        ],
      },
    }],
  }],
});

test("GET verification returns the challenge only for a safely matched token", async () => {
  const webhook = await webhookModule();
  assert.equal(
    webhook.verifyWhatsAppWebhookChallenge(
      { mode: "subscribe", token: "verify-token", challenge: "123456" },
      "verify-token"
    ),
    "123456"
  );
  assert.equal(webhook.verifyWhatsAppWebhookChallenge({ mode: "subscribe", token: "wrong", challenge: "123456" }, "verify-token"), null);
  assert.equal(webhook.verifyWhatsAppWebhookChallenge({ mode: "other", token: "verify-token", challenge: "123456" }, "verify-token"), null);
});

test("POST signature verification accepts exact raw bytes and rejects invalid or missing signatures", async () => {
  const webhook = await webhookModule();
  const secret = "fake-meta-app-secret";
  const signature = `sha256=${createHmac("sha256", secret).update(rawStatusPayload).digest("hex")}`;
  assert.equal(webhook.verifyWhatsAppWebhookSignature(rawStatusPayload, signature, secret), true);
  assert.equal(webhook.verifyWhatsAppWebhookSignature(`${rawStatusPayload} `, signature, secret), false);
  assert.equal(webhook.verifyWhatsAppWebhookSignature(rawStatusPayload, "sha256=00", secret), false);
  assert.equal(webhook.verifyWhatsAppWebhookSignature(rawStatusPayload, null, secret), false);
});

test("webhook parsing extracts only sent, delivered, read, and failed delivery statuses", async () => {
  const webhook = await webhookModule();
  const parsed = webhook.parseWhatsAppStatusWebhook(JSON.parse(rawStatusPayload));
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.events.map((event: { providerMessageId: string; status: string }) => [event.providerMessageId, event.status]), [
    ["wamid.sent", "SENT"],
    ["wamid.delivered", "DELIVERED"],
    ["wamid.read", "READ"],
    ["wamid.failed", "FAILED"],
  ]);
  assert.equal(parsed.events[3].errorCode, "131026");
  assert.equal(parsed.events[3].errorMessage, "Message undeliverable: Recipient unavailable");

  const unsupported = webhook.parseWhatsAppStatusWebhook({ object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: { messages: [{ text: { body: "ignore me" } }], statuses: [{ id: "x", status: "deleted" }] } }] }] });
  assert.deepEqual(unsupported, { ok: true, events: [] });
  assert.deepEqual(webhook.parseWhatsAppStatusWebhook(null), { ok: false, events: [] });
  assert.deepEqual(webhook.parseWhatsAppStatusWebhook({ object: "whatsapp_business_account" }), { ok: false, events: [] });
});

test("duplicate and out-of-order statuses cannot regress delivery state", async () => {
  const webhook = await webhookModule();
  const sent = { providerMessageId: "wamid.1", status: "SENT", occurredAt: new Date("2026-12-01T00:00:00Z"), errorCode: null, errorMessage: null };
  const delivered = { ...sent, status: "DELIVERED", occurredAt: new Date("2026-12-01T00:01:00Z") };
  const read = { ...sent, status: "READ", occurredAt: new Date("2026-12-01T00:02:00Z") };

  const sentState = webhook.advanceWhatsAppDeliveryState(null, sent);
  const deliveredState = webhook.advanceWhatsAppDeliveryState(sentState, delivered);
  const readState = webhook.advanceWhatsAppDeliveryState(deliveredState, read);
  assert.equal(readState.deliveryStatus, "READ");
  assert.equal(webhook.advanceWhatsAppDeliveryState(readState, sent), readState, "older sent event must be ignored");
  assert.equal(webhook.advanceWhatsAppDeliveryState(deliveredState, delivered), deliveredState, "duplicate event must be harmless");

  const olderRead = { ...read, occurredAt: new Date("2026-11-30T23:59:00Z") };
  assert.equal(webhook.advanceWhatsAppDeliveryState(deliveredState, olderRead), deliveredState, "older higher-rank event must be ignored");
});

test("dedicated route is signature-gated and cannot mutate commerce state", async () => {
  const route = await readFile(new URL("../src/app/api/webhooks/whatsapp/route.ts", import.meta.url), "utf8");
  assert.match(route, /verifyWhatsAppWebhookChallenge/);
  assert.match(route, /verifyWhatsAppWebhookSignature/);
  assert.match(route, /await request\.text\(\)/);
  assert.match(route, /whatsAppDispatch\.updateMany/);
  assert.match(route, /deliveryStatusRank:\s*\{\s*lt:/);
  assert.doesNotMatch(route, /order\.(?:update|delete|create)/i);
  assert.doesNotMatch(route, /paymentStatus|refund|inventory|productVariant/i);
});

test("webhook secrets are documented server-only at the bottom of the example environment", async () => {
  const example = await readFile(new URL("../.env.example", import.meta.url), "utf8");
  const verifyIndex = example.lastIndexOf("WHATSAPP_WEBHOOK_VERIFY_TOKEN");
  const secretIndex = example.lastIndexOf("WHATSAPP_APP_SECRET");
  const previousLastSection = example.lastIndexOf("ADMIN_PASSWORD");
  assert.ok(verifyIndex > previousLastSection);
  assert.ok(secretIndex > verifyIndex);
  assert.doesNotMatch(example, /NEXT_PUBLIC_WHATSAPP_(?:WEBHOOK_VERIFY_TOKEN|APP_SECRET)/);
});

test("delivery persistence is additive and indexed by existing provider message ID", async () => {
  const [schema, migration] = await Promise.all([
    readFile(new URL("../prisma/schema.prisma", import.meta.url), "utf8"),
    readFile(new URL("../prisma/migrations/20261119000000_whatsapp_delivery_status/migration.sql", import.meta.url), "utf8").catch(() => ""),
  ]);
  const model = schema.slice(schema.indexOf("model WhatsAppDispatch"), schema.indexOf("model AiConversation"));
  for (const field of ["deliveryStatus", "deliveryStatusRank", "deliveryStatusAt", "deliveredAt", "readAt", "failedAt"]) {
    assert.match(model, new RegExp(`\\b${field}\\b`));
  }
  assert.match(model, /@@index\(\[providerMessageId\]\)/);
  assert.match(migration, /ALTER TABLE "WhatsAppDispatch"/);
  assert.match(migration, /"deliveryStatusRank" INTEGER NOT NULL DEFAULT 0/);
  assert.match(migration, /CREATE INDEX "WhatsAppDispatch_providerMessageId_idx"/);
  assert.doesNotMatch(migration, /\b(?:DROP|DELETE|TRUNCATE)\b/i);
});
