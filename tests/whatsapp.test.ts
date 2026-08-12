import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { normalizeGhanaWhatsAppNumber, normalizeWhatsAppNumber } from "../src/lib/phone.ts";
import {
  buildWhatsAppTemplatePayload,
  getWhatsAppConfig,
  isWhatsAppConfigured,
  orderWhatsAppEventsForTransition,
  templateNameForOrderEvent,
} from "../src/lib/whatsappProtocol.ts";

test("normalizes local Ghana mobile numbers to international digits", () => {
  assert.equal(normalizeGhanaWhatsAppNumber("0244 123 456"), "233244123456");
  assert.equal(normalizeGhanaWhatsAppNumber("+233 24 412 3456"), "233244123456");
});

test("rejects malformed or non-Ghana numbers", () => {
  assert.equal(normalizeGhanaWhatsAppNumber("12345"), null);
  assert.equal(normalizeGhanaWhatsAppNumber("+1 202 555 0100"), null);
});

test("normalizes valid international recipients while keeping Ghana compatibility", () => {
  assert.equal(normalizeWhatsAppNumber("+1 (202) 555-0100"), "12025550100");
  assert.equal(normalizeWhatsAppNumber("0044 7700 900123"), "447700900123");
  assert.equal(normalizeWhatsAppNumber("0244 123 456"), "233244123456");
  assert.equal(normalizeWhatsAppNumber("000"), null);
});

test("configuration, templates, and official Cloud API payload remain server-only", () => {
  const environment = {
    WHATSAPP_ACCESS_TOKEN: "server-secret",
    WHATSAPP_PHONE_NUMBER_ID: "phone-id",
    WHATSAPP_TEMPLATE_LANGUAGE: "en_GB",
    WHATSAPP_ORDER_SHIPPED_TEMPLATE_NAME: "order_shipped",
  } as NodeJS.ProcessEnv;
  assert.equal(isWhatsAppConfigured(environment), true);
  assert.equal(getWhatsAppConfig(environment).language, "en_GB");
  assert.equal(templateNameForOrderEvent("ORDER_SHIPPED", environment), "order_shipped");
  assert.equal(templateNameForOrderEvent("ORDER_DELIVERED", { WHATSAPP_ORDER_STATUS_TEMPLATE_NAME: "legacy" } as NodeJS.ProcessEnv), "legacy");
  const payload = buildWhatsAppTemplatePayload({
    to: "233244123456",
    templateName: "order_shipped",
    language: "en_GB",
    parameters: [{ type: "text", text: "LMP-100" }],
  });
  assert.equal(payload.messaging_product, "whatsapp");
  assert.equal(payload.recipient_type, "individual");
  assert.equal(payload.template.name, "order_shipped");
  assert.equal(payload.template.components?.[0].parameters[0].text, "LMP-100");
});

test("order transitions generate each transactional event once", () => {
  assert.deepEqual(orderWhatsAppEventsForTransition({ previousStatus: "PROCESSING", nextStatus: "SHIPPED", previousPaymentStatus: "PENDING", nextPaymentStatus: "PAID" }), ["PAYMENT_CONFIRMED", "ORDER_SHIPPED"]);
  assert.deepEqual(orderWhatsAppEventsForTransition({ previousStatus: "CANCELLED", nextStatus: "CANCELLED", previousPaymentStatus: "PAID", nextPaymentStatus: "REFUNDED" }), ["ORDER_REFUNDED"]);
  assert.deepEqual(orderWhatsAppEventsForTransition({ previousStatus: "SHIPPED", nextStatus: "SHIPPED", previousPaymentStatus: "PAID", nextPaymentStatus: "PAID" }), []);
});

test("order mutations settle notification failures after persistence and dispatches are duplicate-safe", async () => {
  const [orders, checkout, whatsapp, schema, system] = await Promise.all([
    readFile(new URL("../src/app/api/admin/orders/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/app/api/checkout/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/lib/whatsapp.ts", import.meta.url), "utf8"),
    readFile(new URL("../prisma/schema.prisma", import.meta.url), "utf8"),
    readFile(new URL("../src/app/api/admin/system-status/route.ts", import.meta.url), "utf8"),
  ]);
  assert.match(orders, /Promise\.allSettled\(tasks\)/);
  assert.match(checkout, /Promise\.allSettled\(notificationTasks\)/);
  assert.match(whatsapp, /dedupeKey = `order:/);
  assert.match(whatsapp, /whatsAppDispatch\.updateMany/);
  assert.match(whatsapp, /data:\s*\{[\s\S]*?status: "PROCESSING",[\s\S]*?recipient,[\s\S]*?templateName,/);
  assert.match(schema, /dedupeKey\s+String\s+@unique/);
  assert.match(system, /approvalStatus/);
  assert.doesNotMatch(system, /accessToken:/);
});
