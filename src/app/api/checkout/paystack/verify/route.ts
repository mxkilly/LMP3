import { after, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { verifyOrderAccessToken } from "@/lib/orderAccess";
import { getClientIp, LIMITS, rateLimit } from "@/lib/rateLimit";
import { isPaystackEnabled, verifyPaystackTransaction } from "@/lib/paystack";
import {
  finalizeVerifiedPaystackPayment,
  processPaymentOutbox,
  reconcileUnsuccessfulPaystackAttempt,
} from "@/lib/paymentLifecycle";

const schema = z.object({
  orderNumber: z.string().min(1).max(80),
  reference: z.string().regex(/^[A-Za-z0-9._=-]{8,100}$/),
  accessToken: z.string().min(1).max(128),
});

export async function POST(req: NextRequest) {
  if (!isPaystackEnabled()) {
    return NextResponse.json({ error: "Online payment is not enabled in this environment." }, { status: 503 });
  }
  const ip = getClientIp(req);
  if (!(await rateLimit(`paystack-verify:${ip}`, LIMITS.checkout.limit * 2, LIMITS.checkout.windowMs))) {
    return NextResponse.json({ error: "Too many verification requests." }, { status: 429 });
  }
  try {
    const input = schema.parse(await req.json());
    const attempt = await prisma.paymentAttempt.findUnique({
      where: { reference: input.reference },
      include: { order: true },
    });
    if (!attempt || attempt.order.orderNumber !== input.orderNumber) {
      return NextResponse.json({ error: "Payment attempt not found." }, { status: 404 });
    }
    const session = await getSession();
    const authorized = verifyOrderAccessToken(input.orderNumber, input.accessToken) ||
      Boolean(session?.userId && session.userId === attempt.order.userId);
    if (!authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const transaction = await verifyPaystackTransaction(attempt.reference);
    if (transaction.status !== "success") {
      const status = await reconcileUnsuccessfulPaystackAttempt(attempt.id, transaction.status);
      return NextResponse.json({ verified: false, status });
    }
    const result = await finalizeVerifiedPaystackPayment(attempt.id, transaction);
    if (result.state === "PAID") after(() => processPaymentOutbox());
    return NextResponse.json({ verified: result.state !== "REFUND_REQUIRED", state: result.state, orderNumber: result.orderNumber });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0]?.message ?? "Invalid verification request." }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "";
    if (message.startsWith("PAYSTACK_VERIFY:")) {
      return NextResponse.json({ error: "Paystack verification did not match this order." }, { status: 409 });
    }
    console.error("[paystack/verify]", error);
    return NextResponse.json({ error: "Payment verification is temporarily unavailable." }, { status: 502 });
  }
}
