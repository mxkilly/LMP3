import test from "node:test";
import assert from "node:assert/strict";
import {
  aiVisualizationReadinessState,
  whatsappSystemReadinessState,
} from "../src/lib/systemReadiness.ts";

test("AI visualization readiness distinguishes ready, disabled, missing, and runtime error states", () => {
  const configured = { openAiConfigured: true, blobConfigured: true, modelConfigured: true, cacheReachable: true };
  assert.equal(aiVisualizationReadinessState({ ...configured, featureEnabled: true }), "READY");
  assert.equal(aiVisualizationReadinessState({ ...configured, featureEnabled: false }), "CONFIGURED_DISABLED");
  assert.equal(aiVisualizationReadinessState({ ...configured, featureEnabled: true, blobConfigured: false }), "MISSING");
  assert.equal(aiVisualizationReadinessState({ ...configured, featureEnabled: true, cacheReachable: false }), "ERROR");
});

test("WhatsApp readiness requires core delivery configuration and approvals but not enabled AI retries", () => {
  const ready = {
    accessTokenConfigured: true,
    phoneNumberIdConfigured: true,
    businessAccountIdConfigured: true,
    webhookReady: true,
    allOrderTemplatesConfigured: true,
    aiHandoffConfigured: true,
    templateApprovalsVerified: true,
  };
  assert.equal(whatsappSystemReadinessState(ready), "READY");
  assert.equal(whatsappSystemReadinessState({ ...ready, webhookReady: false }), "PARTIAL");
  assert.equal(whatsappSystemReadinessState({ ...ready, allOrderTemplatesConfigured: false }), "PARTIAL");
  assert.equal(whatsappSystemReadinessState({
    accessTokenConfigured: false,
    phoneNumberIdConfigured: false,
    businessAccountIdConfigured: false,
    webhookReady: false,
    allOrderTemplatesConfigured: false,
    aiHandoffConfigured: false,
    templateApprovalsVerified: false,
  }), "MISSING");
});
