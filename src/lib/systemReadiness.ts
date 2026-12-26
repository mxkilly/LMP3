export type SystemReadinessState =
  | "READY"
  | "CONFIGURED_DISABLED"
  | "PARTIAL"
  | "MISSING"
  | "ERROR";

export function aiVisualizationReadinessState(input: {
  featureEnabled: boolean;
  openAiConfigured: boolean;
  blobConfigured: boolean;
  modelConfigured: boolean;
  cacheReachable: boolean;
}): SystemReadinessState {
  if (!input.openAiConfigured || !input.blobConfigured || !input.modelConfigured) return "MISSING";
  if (!input.featureEnabled) return "CONFIGURED_DISABLED";
  if (!input.cacheReachable) return "ERROR";
  return "READY";
}

export function whatsappSystemReadinessState(input: {
  accessTokenConfigured: boolean;
  phoneNumberIdConfigured: boolean;
  businessAccountIdConfigured: boolean;
  webhookReady: boolean;
  allOrderTemplatesConfigured: boolean;
  aiHandoffConfigured: boolean;
  templateApprovalsVerified: boolean;
}): SystemReadinessState {
  const checks = Object.values(input);
  if (!checks.some(Boolean)) return "MISSING";
  return checks.every(Boolean) ? "READY" : "PARTIAL";
}
