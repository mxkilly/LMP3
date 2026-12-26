import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import {
  EVENT_TEMPLATE_VARIABLES,
  ORDER_WHATSAPP_EVENTS,
} from "../src/lib/whatsappProtocol.ts";

const execFileAsync = promisify(execFile);
const validator = fileURLToPath(new URL("../scripts/validate-production-env.mjs", import.meta.url));
const pooledUrl = "postgresql://app:password@ep-test-pooler.us-east-2.aws.neon.tech/lampsi?sslmode=require";
const directUrl = "postgresql://app:password@ep-test.us-east-2.aws.neon.tech/lampsi?sslmode=require";
const baseEnvironment: NodeJS.ProcessEnv = {
  PATH: process.env.PATH,
  SystemRoot: process.env.SystemRoot,
  DATABASE_URL: pooledUrl,
  DIRECT_DATABASE_URL: directUrl,
  AUTH_SECRET: "a".repeat(48),
  ADMIN_SETUP_TOKEN: "b".repeat(48),
  NEXT_PUBLIC_SITE_URL: "https://shop.example.com",
  NEXT_PUBLIC_PAYSTACK_ENABLED: "false",
};

const productionOrderTemplates = {
  WHATSAPP_ORDER_PLACED_TEMPLATE_NAME: "lampsi_order_placed",
  WHATSAPP_PAYMENT_CONFIRMED_TEMPLATE_NAME: "lampsi_payment_confirmed",
  WHATSAPP_ORDER_CONFIRMED_TEMPLATE_NAME: "lampsi_order_confirmed",
  WHATSAPP_ORDER_PROCESSING_TEMPLATE_NAME: "lampsi_order_processing",
  WHATSAPP_ORDER_SHIPPED_TEMPLATE_NAME: "lampsi_order_shipped",
  WHATSAPP_ORDER_DELIVERED_TEMPLATE_NAME: "lampsi_order_delivered",
  WHATSAPP_ORDER_CANCELLED_TEMPLATE_NAME: "lampsi_order_cancelled",
  WHATSAPP_ORDER_REFUNDED_TEMPLATE_NAME: "lampsi_order_refunded",
};

async function validationFailure(environment: NodeJS.ProcessEnv): Promise<string> {
  try {
    await execFileAsync(process.execPath, [validator], { env: environment });
  } catch (error) {
    const result = error as { stdout?: string; stderr?: string };
    return `${result.stdout ?? ""}${result.stderr ?? ""}`;
  }
  assert.fail("environment validation unexpectedly passed");
}

test("all eight order events retain dedicated Production template variables", () => {
  assert.equal(ORDER_WHATSAPP_EVENTS.length, 8);
  assert.deepEqual(
    ORDER_WHATSAPP_EVENTS.map((event) => EVENT_TEMPLATE_VARIABLES[event]),
    Object.keys(productionOrderTemplates)
  );
});

test("order and AI handoff template builders preserve exact ordered BODY contracts", async () => {
  const protocol = await import("../src/lib/whatsappProtocol.ts");
  assert.equal(typeof protocol.buildOrderTemplateParameters, "function");
  assert.equal(typeof protocol.buildAiHandoffTemplateParameters, "function");
  assert.deepEqual(
    protocol.buildOrderTemplateParameters({
      customerName: "Ama",
      orderNumber: "LMP-20260831-1001",
      trackingReference: "TRK-10001",
    }),
    [
      { type: "text", text: "Ama" },
      { type: "text", text: "LMP-20260831-1001" },
      { type: "text", text: "TRK-10001" },
    ]
  );
  assert.deepEqual(
    protocol.buildAiHandoffTemplateParameters({
      topic: "Delivery issue",
      orderReference: null,
      summary: "Customer needs help with a delivery question.",
      adminUrl: "https://lampsi.example/admin/ai-assistant/handoffs/fake",
    }),
    [
      { type: "text", text: "Delivery issue" },
      { type: "text", text: "Not supplied" },
      { type: "text", text: "Customer needs help with a delivery question." },
      { type: "text", text: "https://lampsi.example/admin/ai-assistant/handoffs/fake" },
    ]
  );
});

test("Production validation keeps WhatsApp optional but pairs sender credentials", async () => {
  const optional = await execFileAsync(process.execPath, [validator], { env: baseEnvironment });
  assert.match(optional.stdout, /Deployment environment validation passed/);

  const failure = await validationFailure({
    ...baseEnvironment,
    WHATSAPP_ACCESS_TOKEN: "secret-token",
  });
  assert.match(failure, /credentials are partial/);
  assert.match(failure, /WHATSAPP_ACCESS_TOKEN/);
  assert.match(failure, /WHATSAPP_PHONE_NUMBER_ID/);
});

test("fresh Production order notifications require all dedicated templates and reject legacy fallback", async () => {
  const credentials = {
    WHATSAPP_ACCESS_TOKEN: "secret-token",
    WHATSAPP_PHONE_NUMBER_ID: "123456789",
  };
  const partial = await validationFailure({
    ...baseEnvironment,
    ...credentials,
    WHATSAPP_ORDER_PLACED_TEMPLATE_NAME: "lampsi_order_placed",
  });
  assert.match(partial, /all eight dedicated order template variables/);
  assert.match(partial, /WHATSAPP_ORDER_REFUNDED_TEMPLATE_NAME/);

  const complete = await execFileAsync(process.execPath, [validator], {
    env: { ...baseEnvironment, ...credentials, ...productionOrderTemplates },
  });
  assert.match(complete.stdout, /Deployment environment validation passed/);

  const legacy = await validationFailure({
    ...baseEnvironment,
    ...credentials,
    ...productionOrderTemplates,
    WHATSAPP_ORDER_STATUS_TEMPLATE_NAME: "legacy_status",
  });
  assert.match(legacy, /Remove WHATSAPP_ORDER_STATUS_TEMPLATE_NAME/);
});

test("WhatsApp readiness exposes names and booleans but never secret values", async () => {
  const protocol = await import("../src/lib/whatsappProtocol.ts");
  assert.equal(typeof protocol.getWhatsAppEnvironmentReadiness, "function");
  const readiness = protocol.getWhatsAppEnvironmentReadiness({
    WHATSAPP_ACCESS_TOKEN: "never-return-this-token",
    WHATSAPP_PHONE_NUMBER_ID: "123456789",
    WHATSAPP_BUSINESS_ACCOUNT_ID: "987654321",
    WHATSAPP_TEMPLATE_LANGUAGE: "en_US",
    WHATSAPP_AI_HANDOFF_TEMPLATE_NAME: "lampsi_ai_handoff",
    WHATSAPP_WEBHOOK_VERIFY_TOKEN: "never-return-this-verify-token",
    WHATSAPP_APP_SECRET: "never-return-this-app-secret",
    AI_HANDOFF_WHATSAPP_RETRY_WORKER_ENABLED: "false",
    ...productionOrderTemplates,
  } as NodeJS.ProcessEnv);

  assert.equal(readiness.senderCredentialsConfigured, true);
  assert.equal(readiness.businessAccountIdConfigured, true);
  assert.equal(readiness.language, "en_US");
  assert.equal(readiness.aiHandoff.configuredName, "lampsi_ai_handoff");
  assert.equal(readiness.orderTemplates.length, 8);
  assert.equal(readiness.webhook.ready, true);
  assert.equal(readiness.retryWorkerEnabled, false);
  const serialized = JSON.stringify(readiness);
  assert.doesNotMatch(serialized, /never-return-this/);
});

test("example configuration uses the approved names and keeps retries disabled", async () => {
  const example = await readFile(new URL("../.env.example", import.meta.url), "utf8");
  for (const [variable, name] of Object.entries(productionOrderTemplates)) {
    assert.match(example, new RegExp(`${variable}="${name}"`));
  }
  assert.match(example, /WHATSAPP_AI_HANDOFF_TEMPLATE_NAME="lampsi_ai_handoff"/);
  assert.match(example, /AI_HANDOFF_WHATSAPP_RETRY_WORKER_ENABLED="false"/);
  assert.doesNotMatch(example, /^#?\s*WHATSAPP_ORDER_STATUS_TEMPLATE_NAME=/m);
});

test("AI handoff readiness explains every missing prerequisite", async () => {
  const protocol = await import("../src/lib/whatsappProtocol.ts");
  assert.equal(typeof protocol.getAiHandoffWhatsAppReadiness, "function");
  const result = protocol.getAiHandoffWhatsAppReadiness({
    environment: {
      WHATSAPP_ACCESS_TOKEN: "token",
      WHATSAPP_PHONE_NUMBER_ID: "phone-id",
      WHATSAPP_AI_HANDOFF_TEMPLATE_NAME: "lampsi_ai_handoff",
      AI_HANDOFF_WHATSAPP_RETRY_WORKER_ENABLED: "false",
    } as NodeJS.ProcessEnv,
    recipientConfigured: false,
    templateApprovalStatus: "PENDING",
  });
  assert.equal(result.ready, false);
  assert.deepEqual(result.issues, [
    "The AI handoff template is not approved by Meta (PENDING).",
    "Add a valid Admin WhatsApp recipient.",
    "Configure the external retry scheduler before enabling the retry worker.",
  ]);
});

test("Admin readiness reports non-secret WhatsApp configuration and template approval", async () => {
  const [route, page, aiRoute, aiForm] = await Promise.all([
    readFile(new URL("../src/app/api/admin/system-status/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/app/admin/system/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/app/api/admin/ai-assistant/settings/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/components/admin/ai-assistant/AiSettingsForm.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(route, /getWhatsAppEnvironmentReadiness/);
  assert.match(route, /configuredName/);
  assert.match(route, /retryWorkerEnabled/);
  assert.match(route, /webhook/);
  assert.match(route, /ai-visualization/);
  assert.match(route, /OPENAI_PRODUCT_VISUAL_MODEL/);
  assert.match(route, /aiVisualizationReadinessState/);
  assert.match(route, /whatsappSystemReadinessState/);
  assert.match(page, /Sender credentials/);
  assert.match(page, /Webhook verification/);
  assert.match(page, /AI Product Visualization/);
  assert.match(page, /OpenAI API key/);
  assert.match(page, /Blob storage token/);
  assert.match(page, /Configured but disabled/);
  assert.match(aiRoute, /templateApprovalStatus/);
  assert.match(aiRoute, /readinessIssues/);
  assert.match(aiForm, /readinessIssues/);
  assert.doesNotMatch(route, /accessToken:\s*process\.env/);
  assert.doesNotMatch(route, /appSecret:\s*process\.env/);
});
