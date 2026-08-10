import { NextResponse } from "next/server";
import { getPublicSettings } from "@/lib/siteSettings.server";
import { getPaystackSystemStatus } from "@/lib/paymentMethods.server";
import { resolvePaymentMethodAvailability } from "@/lib/paymentMethods";

export const dynamic = "force-dynamic";

export async function GET() {
  const settings = await getPublicSettings();
  const paymentMethods = resolvePaymentMethodAvailability(settings, getPaystackSystemStatus());
  return NextResponse.json(
    {
      settings,
      paymentMethods: {
        payOnDelivery: paymentMethods.payOnDelivery,
        onlinePayment: paymentMethods.onlinePayment,
        anyAvailable: paymentMethods.anyAvailable,
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
