import { after, NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  getPaystackReference,
  getPaystackSecret,
  hashPaystackEvent,
  verifyPaystackSignature,
  verifyPaystackTransaction,
  type PaystackTransaction,
} from "@/lib/paystack";
import {
  finalizeVerifiedPaystackPayment,
  processPaymentOutbox,
  reconcileUnsuccessfulPaystackAttempt,
} from "@/lib/paymentLifecycle";

type WebhookBody = { event?: unknown; data?: unknown };

function refundProviderId(data: Record<string, unknown>): string | null {
  const id = data.id;
  if (typeof id === "string" && /^\d+$/.test(id)) return id;
  if (typeof id === "number" && Number.isSafeInteger(id) && id >= 0) return String(id);
  return null;
}

function refundReference(data: Record<string, unknown>): string | null {
  if (typeof data.transaction_reference === "string") return data.transaction_reference;
  if (typeof data.reference === "string") return data.reference;
  const transaction = data.transaction;
  if (typeof transaction === "string") return transaction;
  if (transaction && typeof transaction === "object" && !Array.isArray(transaction)) {
    const reference = (transaction as Record<string, unknown>).reference;
    return typeof reference === "string" ? reference : null;
  }
  return null;
}

async function processRefundEvent(eventType: string, data: Record<string, unknown>): Promise<string> {
  const providerRefundId = refundProviderId(data);
  const reference = refundReference(data);
  if (!providerRefundId && !reference) return "REFUND_UNMATCHED";
  return prisma.$transaction(async (tx) => {
    let refund = providerRefundId
      ? await tx.paymentRefund.findUnique({ where: { providerRefundId } })
      : null;
    if (!refund && reference) {
      const attempt = await tx.paymentAttempt.findUnique({ where: { reference } });
      if (attempt) {
        refund = await tx.paymentRefund.findFirst({
          where: { paymentAttemptId: attempt.id },
          orderBy: { createdAt: "desc" },
        });
      }
    }
    if (!refund) return "REFUND_UNMATCHED";
    const statusByEvent: Record<string, string> = {
      "refund.pending": "PENDING",
      "refund.processing": "PROCESSING",
      "refund.needs-attention": "NEEDS_ATTENTION",
      "refund.failed": "FAILED",
      "refund.processed": "PROCESSED",
    };
    const status = statusByEvent[eventType];
    if (!status) return "REFUND_IGNORED";
    await tx.paymentRefund.update({
      where: { id: refund.id },
      data: {
        status,
        providerRefundId: providerRefundId ?? refund.providerRefundId,
        processedAt: status === "PROCESSED" ? new Date() : null,
      },
    });
    if (status === "PROCESSED") {
      await tx.order.updateMany({
        where: { id: refund.orderId, paymentStatus: "REFUND_PENDING" },
        data: { paymentStatus: "REFUNDED" },
      });
      await tx.paymentAttempt.updateMany({
        where: { id: refund.paymentAttemptId, status: "SUCCESS" },
        data: { status: "REVERSED" },
      });
    }
    return `REFUND_${status}`;
  });
}

export async function POST(req: NextRequest) {
  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > 1_000_000) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }
  let secret: string;
  try {
    secret = getPaystackSecret();
  } catch {
    return NextResponse.json({ error: "Webhook is not configured" }, { status: 503 });
  }
  const rawBody = await req.text();
  if (Buffer.byteLength(rawBody, "utf8") > 1_000_000) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }
  if (!verifyPaystackSignature(rawBody, req.headers.get("x-paystack-signature"), secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: WebhookBody;
  try {
    payload = JSON.parse(rawBody) as WebhookBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (typeof payload.event !== "string" || !payload.data || typeof payload.data !== "object" || Array.isArray(payload.data)) {
    return NextResponse.json({ error: "Invalid webhook event" }, { status: 400 });
  }
  const eventType = payload.event;
  const transaction = payload.data as PaystackTransaction;
  const reference = getPaystackReference(transaction) ?? refundReference(payload.data as Record<string, unknown>);
  const eventKey = hashPaystackEvent(rawBody);

  let event = await prisma.paymentWebhookEvent.findUnique({
    where: { provider_eventKey: { provider: "PAYSTACK", eventKey } },
  });
  if (!event) {
    try {
      event = await prisma.paymentWebhookEvent.create({
        data: { provider: "PAYSTACK", eventType, eventKey, reference },
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
      event = await prisma.paymentWebhookEvent.findUniqueOrThrow({
        where: { provider_eventKey: { provider: "PAYSTACK", eventKey } },
      });
    }
  }
  if (event.processedAt) return NextResponse.json({ received: true, duplicate: true });
  const processingStartedAt = new Date();
  const processingClaim = await prisma.paymentWebhookEvent.updateMany({
    where: {
      id: event.id,
      processedAt: null,
      OR: [
        { processingAt: null },
        { processingAt: { lte: new Date(processingStartedAt.getTime() - 60_000) } },
      ],
    },
    data: { processingAt: processingStartedAt },
  });
  if (processingClaim.count !== 1) return NextResponse.json({ received: true, duplicate: true });

  try {
    let result = "IGNORED";
    let attemptId: string | null = null;
    if (eventType === "charge.success") {
      if (!reference) throw new Error("WEBHOOK_REFERENCE_MISSING");
      const attempt = await prisma.paymentAttempt.findUnique({ where: { reference } });
      if (!attempt) throw new Error("WEBHOOK_ATTEMPT_NOT_FOUND");
      attemptId = attempt.id;
      const verified = await verifyPaystackTransaction(reference);
      const finalized = await finalizeVerifiedPaystackPayment(attempt.id, verified);
      result = finalized.state;
      if (finalized.state === "PAID") after(() => processPaymentOutbox());
    } else if (["charge.failed", "charge.abandoned"].includes(eventType) && reference) {
      const attempt = await prisma.paymentAttempt.findUnique({ where: { reference } });
      if (attempt) {
        attemptId = attempt.id;
        result = await reconcileUnsuccessfulPaystackAttempt(attempt.id, eventType.slice("charge.".length));
      }
    } else if (eventType.startsWith("refund.")) {
      result = await processRefundEvent(eventType, payload.data as Record<string, unknown>);
    }
    await prisma.paymentWebhookEvent.update({
      where: { id: event.id },
      data: { paymentAttemptId: attemptId, processingAt: null, processedAt: new Date(), processingResult: result, error: null },
    });
    return NextResponse.json({ received: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Webhook processing failed";
    const permanentRejection = message.startsWith("PAYSTACK_VERIFY:") || [
      "WEBHOOK_REFERENCE_MISSING",
      "WEBHOOK_ATTEMPT_NOT_FOUND",
      "PAYSTACK_TRANSACTION_CONFLICT",
      "PAYMENT_ORDER_ALREADY_FULFILLED",
    ].includes(message);
    await prisma.paymentWebhookEvent.update({
      where: { id: event.id },
      data: {
        processingAt: null,
        processedAt: permanentRejection ? new Date() : null,
        processingResult: permanentRejection ? "REJECTED" : null,
        error: message.slice(0, 500),
      },
    });
    console.error("[paystack/webhook]", error);
    return permanentRejection
      ? NextResponse.json({ received: true, rejected: true })
      : NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
