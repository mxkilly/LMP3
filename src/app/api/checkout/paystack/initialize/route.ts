import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { verifyOrderAccessToken } from "@/lib/orderAccess";
import { getClientIp, rateLimit, LIMITS } from "@/lib/rateLimit";
import { z } from "zod";

const schema = z.object({
  orderNumber: z.string().min(1).max(80),
  accessToken: z.string().min(32).max(128),
});

function getCallbackUrl(req: NextRequest, orderNumber: string, accessToken: string): string {
  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  let origin = req.nextUrl.origin;

  if (configuredSiteUrl) {
    try {
      const configured = new URL(configuredSiteUrl);
      if (configured.protocol === "https:" || configured.protocol === "http:") origin = configured.origin;
    } catch {
      // The production environment validator reports malformed configured URLs.
    }
  }

  const callback = new URL("/checkout/success", origin);
  callback.searchParams.set("order", orderNumber);
  callback.searchParams.set("paystack", "1");
  callback.searchParams.set("access", accessToken);
  return callback.toString();
}

export async function POST(req: NextRequest) {
  const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;
  if (process.env.NEXT_PUBLIC_PAYSTACK_ENABLED !== "true" || !PAYSTACK_SECRET) {
    return NextResponse.json({ error: "Paystack not configured. Set PAYSTACK_SECRET_KEY in .env" }, { status: 503 });
  }
  if (!(await rateLimit(`paystack:${getClientIp(req)}`, LIMITS.checkout.limit, LIMITS.checkout.windowMs))) {
    return NextResponse.json({ error: "Too many payment attempts. Please wait a moment." }, { status: 429 });
  }

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid data" }, { status: 400 });

  const { orderNumber, accessToken } = parsed.data;
  if (!verifyOrderAccessToken(orderNumber, accessToken)) {
    return NextResponse.json({ error: "Invalid order access" }, { status: 403 });
  }
  const order = await prisma.order.findUnique({
    where: { orderNumber },
    select: { email: true, paymentMethod: true, paymentStatus: true, total: true },
  });

  if (!order || order.paymentMethod !== "card") {
    return NextResponse.json({ error: "Card-payment order not found" }, { status: 404 });
  }
  if (order.paymentStatus === "PAID") {
    return NextResponse.json({ error: "This order is already paid" }, { status: 409 });
  }
  if (!order.email) {
    return NextResponse.json({ error: "An email address is required for card payments" }, { status: 400 });
  }

  const reference = `LAMPSI-${randomUUID().replace(/-/g, "")}`;

  let res: Response;
  try {
    res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${PAYSTACK_SECRET}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: order.email,
        amount: Math.round(order.total * 100),
        currency: "GHS",
        reference,
        callback_url: getCallbackUrl(req, orderNumber, accessToken),
        metadata: { orderNumber },
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error("[paystack/initialize] request failed", error);
    return NextResponse.json({ error: "Payment service is temporarily unavailable" }, { status: 502 });
  }

  const data = await res.json().catch(() => null);

  if (!res.ok || !data?.status || !data.data?.authorization_url || data.data.reference !== reference) {
    console.error("[paystack/initialize]", data);
    return NextResponse.json({ error: data?.message || "Paystack initialization failed" }, { status: 502 });
  }

  await prisma.order.update({ where: { orderNumber }, data: { paystackRef: reference } });

  return NextResponse.json({
    authorizationUrl: data.data.authorization_url,
    reference,
  });
}
