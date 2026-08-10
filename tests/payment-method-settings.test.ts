import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  assessPaystackSystemConfiguration,
  resolvePaymentMethodAvailability,
} from "../src/lib/paymentMethods.ts";

async function source(path: string): Promise<string> {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

const healthySystem = assessPaystackSystemConfiguration({
  NEXT_PUBLIC_PAYSTACK_ENABLED: "true",
  PAYSTACK_ENVIRONMENT: "test",
  PAYSTACK_SECRET_KEY: "sk_test_unit_only",
  CRON_SECRET: "unit-only-cron-secret",
  VERCEL_ENV: "preview",
});

test("payment settings support POD only, online only, and both", () => {
  const podOnly = resolvePaymentMethodAvailability({
    payment_pod_enabled: "true",
    payment_online_enabled: "false",
  }, healthySystem);
  assert.deepEqual([podOnly.payOnDelivery, podOnly.onlinePayment, podOnly.anyAvailable], [true, false, true]);

  const onlineOnly = resolvePaymentMethodAvailability({
    payment_pod_enabled: "false",
    payment_online_enabled: "true",
  }, healthySystem);
  assert.deepEqual([onlineOnly.payOnDelivery, onlineOnly.onlinePayment, onlineOnly.anyAvailable], [false, true, true]);

  const both = resolvePaymentMethodAvailability({
    payment_pod_enabled: "true",
    payment_online_enabled: "true",
  }, healthySystem);
  assert.deepEqual([both.payOnDelivery, both.onlinePayment, both.anyAvailable], [true, true, true]);
});

test("payment settings retain POD by default and identify an invalid no-method state", () => {
  const defaults = resolvePaymentMethodAvailability({}, healthySystem);
  assert.equal(defaults.payOnDelivery, true);
  assert.equal(defaults.onlinePayment, false);

  const neither = resolvePaymentMethodAvailability({
    payment_pod_enabled: "false",
    payment_online_enabled: "false",
  }, healthySystem);
  assert.equal(neither.anyAvailable, false);
});

test("admin online toggle cannot bypass the system kill switch or unhealthy configuration", () => {
  const killed = resolvePaymentMethodAvailability({ payment_online_enabled: "true" }, assessPaystackSystemConfiguration({
    NEXT_PUBLIC_PAYSTACK_ENABLED: "false",
  }));
  assert.equal(killed.onlineAdminEnabled, true);
  assert.equal(killed.onlinePayment, false);
  assert.equal(killed.system.reason, "KILL_SWITCH_OFF");

  const unhealthy = resolvePaymentMethodAvailability({ payment_online_enabled: "true" }, assessPaystackSystemConfiguration({
    NEXT_PUBLIC_PAYSTACK_ENABLED: "true",
    PAYSTACK_ENVIRONMENT: "test",
  }));
  assert.equal(unhealthy.onlinePayment, false);
  assert.equal(unhealthy.system.reason, "CONFIGURATION_REQUIRED");
});

test("admin settings reject disabling every payment method and expose no secret values", async () => {
  const [route, page] = await Promise.all([
    source("src/app/api/admin/settings/route.ts"),
    source("src/app/admin/settings/page.tsx"),
  ]);
  assert.match(route, /At least one payment method must remain enabled/);
  assert.match(route, /paymentSystem: getPaystackSystemStatus\(\)/);
  assert.match(page, /Enable Pay on Delivery/);
  assert.match(page, /Enable Card &amp; Mobile Money/);
  assert.match(page, /Online payment system configured/);
  assert.doesNotMatch(page, /PAYSTACK_SECRET_KEY|CRON_SECRET|sk_test_|sk_live_/);
});

test("disabled payment methods are hidden in checkout and rejected by server routes", async () => {
  const [page, checkout, initialize, retry] = await Promise.all([
    source("src/app/(store)/checkout/page.tsx"),
    source("src/app/api/checkout/route.ts"),
    source("src/app/api/checkout/paystack/initialize/route.ts"),
    source("src/app/api/checkout/paystack/retry/route.ts"),
  ]);
  assert.match(page, /paymentAvailability\.payOnDelivery/);
  assert.match(page, /paymentAvailability\.onlinePayment/);
  assert.match(page, /No payment methods are currently available/);
  assert.match(checkout, /!paymentMethods\.payOnDelivery/);
  assert.match(checkout, /!paymentMethods\.onlinePayment/);
  assert.match(initialize, /!paymentMethods\.onlinePayment/);
  assert.match(retry, /!paymentMethods\.onlinePayment/);
});

test("checkout uses approved neutral wording", async () => {
  const page = await source("src/app/(store)/checkout/page.tsx");
  assert.match(page, /label: "Secure Online Payment"/);
  assert.match(page, /Secure online payment — pay with Card or Mobile Money\./);
  assert.match(page, /Continue to Secure Payment/);
  assert.match(page, /Pay when your order arrives\. The store will confirm the accepted payment options before delivery\./);
  assert.doesNotMatch(page, /Pay securely on Paystack|Secure Paystack checkout|Continue to Paystack|No card details are collected at checkout/);
});

test("popup resumes the backend transaction and success still verifies server-side", async () => {
  const [popup, checkoutPage, initialize] = await Promise.all([
    source("src/lib/paystackPopup.ts"),
    source("src/app/(store)/checkout/page.tsx"),
    source("src/app/api/checkout/paystack/initialize/route.ts"),
  ]);
  assert.match(popup, /resumeTransaction\(accessCode/);
  assert.match(initialize, /accessCode: initialized\.accessCode/);
  assert.match(checkoutPage, /accessCode: typeof initialized\.accessCode === "string"/);
  assert.match(checkoutPage, /void verifyActivePayment\(payment\)/);
  assert.match(checkoutPage, /fetch\("\/api\/checkout\/paystack\/verify"/);
  assert.doesNotMatch(checkoutPage + popup, /PAYSTACK_SECRET_KEY|NEXT_PUBLIC_PAYSTACK_SECRET_KEY/);
  assert.doesNotMatch(checkoutPage, /cardNumber|card_number|\bcvv\b|\botp\b|momoPin|expiryMonth/i);
});

test("popup cancellation preserves the attempt, duplicate clicks are locked, and fallback reuses the hosted URL", async () => {
  const page = await source("src/app/(store)/checkout/page.tsx");
  const cancelBlock = page.slice(page.indexOf("onCancel:"), page.indexOf("onError:", page.indexOf("onCancel:")));
  assert.match(cancelBlock, /reservation is still active/);
  assert.doesNotMatch(cancelBlock, /fetch\(|\/api\//);
  assert.match(page, /if \(submitLockRef\.current\) return/);
  assert.match(page, /window\.location\.assign\(activePayment\.authorizationUrl\)/);
  assert.match(page, /initialized\.reference !== data\.payment\.reference/);
});
