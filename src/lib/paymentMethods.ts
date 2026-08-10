export const PAYMENT_METHOD_SETTING_KEYS = [
  "payment_pod_enabled",
  "payment_online_enabled",
] as const;

export type PaymentMethodSettings = {
  payment_pod_enabled?: string;
  payment_online_enabled?: string;
};

export type PaystackSystemStatus = {
  deploymentEnabled: boolean;
  configured: boolean;
  available: boolean;
  reason: "AVAILABLE" | "KILL_SWITCH_OFF" | "CONFIGURATION_REQUIRED" | "LIVE_MODE_OUTSIDE_PRODUCTION";
};

type PaymentEnvironment = Partial<Record<
  "NEXT_PUBLIC_PAYSTACK_ENABLED" | "PAYSTACK_ENVIRONMENT" | "PAYSTACK_SECRET_KEY" | "CRON_SECRET" | "VERCEL_ENV",
  string | undefined
>>;

export function assessPaystackSystemConfiguration(env: PaymentEnvironment): PaystackSystemStatus {
  const deploymentEnabled = env.NEXT_PUBLIC_PAYSTACK_ENABLED?.trim() === "true";
  if (!deploymentEnabled) {
    return { deploymentEnabled, configured: false, available: false, reason: "KILL_SWITCH_OFF" };
  }

  const environment = env.PAYSTACK_ENVIRONMENT?.trim().toLowerCase();
  const secret = env.PAYSTACK_SECRET_KEY?.trim();
  const cronSecret = env.CRON_SECRET?.trim();
  const prefixMatches = environment === "test"
    ? secret?.startsWith("sk_test_")
    : environment === "live"
      ? secret?.startsWith("sk_live_")
      : false;

  if (!prefixMatches || !cronSecret) {
    return { deploymentEnabled, configured: false, available: false, reason: "CONFIGURATION_REQUIRED" };
  }
  if (environment === "live" && env.VERCEL_ENV !== "production") {
    return { deploymentEnabled, configured: false, available: false, reason: "LIVE_MODE_OUTSIDE_PRODUCTION" };
  }
  return { deploymentEnabled, configured: true, available: true, reason: "AVAILABLE" };
}

export function resolvePaymentMethodAvailability(
  settings: PaymentMethodSettings,
  system: PaystackSystemStatus
) {
  const payOnDelivery = settings.payment_pod_enabled == null || settings.payment_pod_enabled === ""
    ? true
    : settings.payment_pod_enabled === "true" || settings.payment_pod_enabled === "1";
  const onlineAdminEnabled = settings.payment_online_enabled === "true" || settings.payment_online_enabled === "1";
  const onlinePayment = onlineAdminEnabled && system.available;
  return {
    payOnDelivery,
    onlinePayment,
    onlineAdminEnabled,
    anyAvailable: payOnDelivery || onlinePayment,
    system,
  };
}
