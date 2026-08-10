import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { verifyOrderAccessToken } from "@/lib/orderAccess";
import { absoluteUrl } from "@/lib/siteUrl";
import { getClientIp, LIMITS, rateLimit } from "@/lib/rateLimit";
import { initializePaystackTransaction, isPaystackEnabled } from "@/lib/paystack";
import { getPaymentMethodAvailability } from "@/lib/paymentMethods.server";

const schema = z.object({
  orderNumber: z.string().min(1).max(80),
  attemptId: z.string().min(1).max(80),
  accessToken: z.string().min(1).max(128),
});

export async function POST(req: NextRequest) {
  const paymentMethods = await getPaymentMethodAvailability();
  if (!isPaystackEnabled() || !paymentMethods.onlinePayment) {
    return NextResponse.json({ error: "Secure online payment is currently unavailable." }, { status: 503 });
  }
  const ip = getClientIp(req);
  if (!(await rateLimit(`paystack-initialize:${ip}`, LIMITS.checkout.limit, LIMITS.checkout.windowMs))) {
    return NextResponse.json({ error: "Too many payment requests. Please wait a moment." }, { status: 429 });
  }

  try {
    const input = schema.parse(await req.json());
    const attempt = await prisma.paymentAttempt.findUnique({
      where: { id: input.attemptId },
      include: { order: true, reservation: true },
    });
    if (!attempt || attempt.order.orderNumber !== input.orderNumber || attempt.provider !== "PAYSTACK") {
      return NextResponse.json({ error: "Payment attempt not found." }, { status: 404 });
    }
    const session = await getSession();
    const authorized = verifyOrderAccessToken(input.orderNumber, input.accessToken) ||
      Boolean(session?.userId && session.userId === attempt.order.userId);
    if (!authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!attempt.order.email) return NextResponse.json({ error: "An email address is required." }, { status: 400 });
    if (attempt.authorizationUrl && attempt.status === "PENDING") {
      return NextResponse.json({
        authorizationUrl: attempt.authorizationUrl,
        accessCode: attempt.accessCode,
        reference: attempt.reference,
        expiresAt: attempt.expiresAt,
      });
    }
    if (["SUCCESS", "FAILED", "ABANDONED", "EXPIRED", "REVERSED"].includes(attempt.status)) {
      return NextResponse.json({ error: "This payment attempt is no longer active. Start a new payment attempt." }, { status: 409 });
    }
    if (!attempt.reservation || attempt.reservation.status !== "ACTIVE" || attempt.expiresAt <= new Date()) {
      return NextResponse.json({ error: "This inventory reservation has expired." }, { status: 409 });
    }

    const startedAt = new Date();
    const leaseUntil = new Date(startedAt.getTime() + 30_000);
    const claimed = await prisma.paymentAttempt.updateMany({
      where: {
        id: attempt.id,
        OR: [
          { status: "CREATED" },
          { status: "INITIALIZING", initializationLeaseUntil: { lte: startedAt } },
        ],
      },
      data: {
        status: "INITIALIZING",
        initializationStartedAt: startedAt,
        initializationLeaseUntil: leaseUntil,
      },
    });
    if (claimed.count !== 1) {
      const current = await prisma.paymentAttempt.findUnique({ where: { id: attempt.id } });
      if (current?.authorizationUrl) {
        return NextResponse.json({ authorizationUrl: current.authorizationUrl, accessCode: current.accessCode, reference: current.reference, expiresAt: current.expiresAt });
      }
      return NextResponse.json({ error: "Payment initialization is already in progress. Please retry shortly." }, { status: 409 });
    }

    try {
      const initialized = await initializePaystackTransaction({
        email: attempt.order.email,
        amountMinor: attempt.expectedAmountMinor,
        reference: attempt.reference,
        callbackUrl: absoluteUrl(`/checkout/success?order=${encodeURIComponent(attempt.order.orderNumber)}&access=${encodeURIComponent(input.accessToken)}&payment_reference=${encodeURIComponent(attempt.reference)}`),
        metadata: {
          orderId: attempt.orderId,
          orderNumber: attempt.order.orderNumber,
          paymentAttemptId: attempt.id,
        },
      });
      const saved = await prisma.paymentAttempt.updateMany({
        where: { id: attempt.id, status: "INITIALIZING", initializationStartedAt: startedAt },
        data: {
          status: "PENDING",
          authorizationUrl: initialized.authorizationUrl,
          accessCode: initialized.accessCode,
          initializedAt: new Date(),
          initializationLeaseUntil: null,
        },
      });
      if (saved.count !== 1) throw new Error("PAYMENT_INITIALIZATION_STATE_CHANGED");
      return NextResponse.json({
        authorizationUrl: initialized.authorizationUrl,
        accessCode: initialized.accessCode,
        reference: attempt.reference,
        expiresAt: attempt.expiresAt,
      });
    } catch (error) {
      // An ambiguous network failure keeps the immutable reference leased. A retry
      // can reclaim it after the lease; no second reference is generated here.
      await prisma.paymentAttempt.updateMany({
        where: { id: attempt.id, status: "INITIALIZING", initializationStartedAt: startedAt },
        data: { gatewayMessage: error instanceof Error ? error.message.slice(0, 500) : "Initialization failed" },
      });
      throw error;
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0]?.message ?? "Invalid payment request." }, { status: 400 });
    }
    console.error("[paystack/initialize]", error);
    return NextResponse.json({ error: "Unable to prepare secure payment. Please retry." }, { status: 502 });
  }
}
