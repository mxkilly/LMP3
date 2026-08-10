import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { verifyOrderAccessToken } from "@/lib/orderAccess";
import { isPaystackEnabled } from "@/lib/paystack";
import { createRetryPaymentAttempt } from "@/lib/paymentLifecycle";
import { getPaymentMethodAvailability } from "@/lib/paymentMethods.server";

const schema = z.object({
  orderNumber: z.string().min(1).max(80),
  accessToken: z.string().min(1).max(128),
  idempotencyKey: z.string().min(16).max(128),
});

export async function POST(req: NextRequest) {
  const paymentMethods = await getPaymentMethodAvailability();
  if (!isPaystackEnabled() || !paymentMethods.onlinePayment) {
    return NextResponse.json({ error: "Secure online payment is currently unavailable." }, { status: 503 });
  }
  try {
    const input = schema.parse(await req.json());
    const order = await prisma.order.findUnique({ where: { orderNumber: input.orderNumber } });
    if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    const session = await getSession();
    const authorized = verifyOrderAccessToken(input.orderNumber, input.accessToken) ||
      Boolean(session?.userId && session.userId === order.userId);
    if (!authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const attempt = await createRetryPaymentAttempt(order.id, input.idempotencyKey);
    return NextResponse.json({ attemptId: attempt.id, reference: attempt.reference, expiresAt: attempt.expiresAt });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "Invalid retry request." }, { status: 400 });
    const messages: Record<string, [string, number]> = {
      PAYMENT_RETRY_NOT_ALLOWED: ["This order cannot be retried.", 409],
      PAYMENT_ATTEMPT_STILL_ACTIVE: ["The previous payment attempt is still active.", 409],
      PAYMENT_RETRY_STOCK_UNAVAILABLE: ["The exact item is no longer available. This order cannot be retried.", 409],
      PAYMENT_RETRY_COUPON_UNAVAILABLE: ["The coupon is no longer available for retry.", 409],
      PAYMENT_RETRY_GIFT_CARD_UNAVAILABLE: ["The gift-card balance is no longer available for retry.", 409],
    };
    if (error instanceof Error && messages[error.message]) {
      const [message, status] = messages[error.message];
      return NextResponse.json({ error: message }, { status });
    }
    console.error("[paystack/retry]", error);
    return NextResponse.json({ error: "Unable to retry payment." }, { status: 500 });
  }
}
