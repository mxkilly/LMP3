import "server-only";

import { getPublicSettings } from "@/lib/siteSettings.server";
import {
  assessPaystackSystemConfiguration,
  resolvePaymentMethodAvailability,
} from "@/lib/paymentMethods";

export function getPaystackSystemStatus() {
  return assessPaystackSystemConfiguration({
    NEXT_PUBLIC_PAYSTACK_ENABLED: process.env.NEXT_PUBLIC_PAYSTACK_ENABLED,
    PAYSTACK_ENVIRONMENT: process.env.PAYSTACK_ENVIRONMENT,
    PAYSTACK_SECRET_KEY: process.env.PAYSTACK_SECRET_KEY,
    CRON_SECRET: process.env.CRON_SECRET,
    VERCEL_ENV: process.env.VERCEL_ENV,
  });
}

export async function getPaymentMethodAvailability() {
  const settings = await getPublicSettings();
  return resolvePaymentMethodAvailability(settings, getPaystackSystemStatus());
}
