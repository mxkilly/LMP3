import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { roundMoney } from "@/lib/commerceRules";
import {
  getPaystackEnvironment,
  generatePaystackReference,
  getReservationTtlMinutes,
  initializePaystackRefund,
  type PaystackTransaction,
  validatePaystackTransaction,
  verifyPaystackTransaction,
} from "@/lib/paystack";
import { sendAdminOrderAlert, sendOrderConfirmation } from "@/lib/email";

const IN_FLIGHT_ATTEMPT_STATUSES = ["CREATED", "INITIALIZING", "PENDING", "ONGOING", "PROCESSING", "QUEUED"];

export type ReservationReleaseReason = "FAILED" | "ABANDONED" | "EXPIRED" | "CANCELLED" | "REVERSED";

export function toMinorUnits(value: number): number {
  const minor = Math.round(roundMoney(value) * 100);
  if (!Number.isSafeInteger(minor) || minor < 0) throw new Error("PAYMENT_AMOUNT_INVALID");
  return minor;
}

async function restoreCouponClaim(tx: Prisma.TransactionClient, claim: {
  id: string;
  couponId: string;
  status: string;
}, now: Date): Promise<void> {
  if (claim.status === "RELEASED") return;
  const released = await tx.couponClaim.updateMany({
    where: { id: claim.id, status: claim.status },
    data: { status: "RELEASED", releasedAt: now },
  });
  if (released.count === 1) {
    await tx.coupon.updateMany({
      where: { id: claim.couponId, usedCount: { gt: 0 } },
      data: { usedCount: { decrement: 1 } },
    });
  }
}

async function restoreGiftCardClaim(tx: Prisma.TransactionClient, claim: {
  id: string;
  giftCardId: string;
  orderId: string;
  amount: Prisma.Decimal;
  status: string;
}, orderNumber: string, now: Date): Promise<void> {
  if (claim.status === "RELEASED") return;
  const released = await tx.giftCardClaim.updateMany({
    where: { id: claim.id, status: claim.status },
    data: { status: "RELEASED", releasedAt: now },
  });
  if (released.count !== 1) return;
  const amount = roundMoney(Number(claim.amount));
  const updated = await tx.giftCard.update({
    where: { id: claim.giftCardId },
    data: { balance: { increment: amount }, isActive: true },
  });
  await tx.giftCardTransaction.create({
    data: {
      giftCardId: claim.giftCardId,
      orderId: claim.orderId,
      type: "RELEASE",
      amount,
      balanceAfter: updated.balance,
      note: `Payment resources released for ${orderNumber}`,
    },
  });
}

export async function releasePaymentReservation(
  tx: Prisma.TransactionClient,
  reservationId: string,
  reason: ReservationReleaseReason
): Promise<{ released: boolean; restockedVariantIds: string[] }> {
  const reservation = await tx.inventoryReservation.findUnique({
    where: { id: reservationId },
    include: {
      order: { select: { orderNumber: true, paymentStatus: true } },
      items: true,
      couponClaims: true,
      giftCardClaims: true,
    },
  });
  if (!reservation || !["ACTIVE", "CONSUMED"].includes(reservation.status)) {
    return { released: false, restockedVariantIds: [] };
  }
  if (reservation.status === "CONSUMED" && !["CANCELLED", "REVERSED"].includes(reason)) {
    return { released: false, restockedVariantIds: [] };
  }

  const now = new Date();
  const nextStatus = reason === "EXPIRED" ? "EXPIRED" : "RELEASED";
  const claimed = await tx.inventoryReservation.updateMany({
    where: { id: reservation.id, status: reservation.status },
    data: { status: nextStatus, releasedAt: now, releaseReason: reason },
  });
  if (claimed.count !== 1) return { released: false, restockedVariantIds: [] };

  const restockedVariantIds: string[] = [];
  for (const item of reservation.items) {
    const before = await tx.productVariant.findUnique({ where: { id: item.variantId }, select: { stock: true } });
    if (!before) throw new Error("RESTOCK_VARIANT_MISSING");
    await tx.productVariant.update({
      where: { id: item.variantId },
      data: { stock: { increment: item.quantity } },
    });
    if (before.stock === 0) restockedVariantIds.push(item.variantId);
  }
  for (const claim of reservation.couponClaims) await restoreCouponClaim(tx, claim, now);
  for (const claim of reservation.giftCardClaims) {
    await restoreGiftCardClaim(tx, claim, reservation.order.orderNumber, now);
  }

  if (reason !== "CANCELLED") {
    await tx.paymentAttempt.updateMany({
      where: { reservationId: reservation.id, status: { in: IN_FLIGHT_ATTEMPT_STATUSES } },
      data: { status: reason, failedAt: now },
    });
    if (reservation.order.paymentStatus !== "PAID") {
      await tx.order.updateMany({
        where: { id: reservation.orderId, paymentStatus: { in: ["PENDING", "FAILED"] } },
        data: { paymentStatus: "FAILED" },
      });
    }
  }
  return { released: true, restockedVariantIds };
}

async function reacquireReleasedReservation(tx: Prisma.TransactionClient, reservation: {
  id: string;
  orderId: string;
  items: Array<{ variantId: string; quantity: number }>;
  couponClaims: Array<{ id: string; couponId: string; status: string }>;
  giftCardClaims: Array<{ id: string; giftCardId: string; amount: Prisma.Decimal; status: string }>;
}): Promise<void> {
  for (const item of reservation.items) {
    const reserved = await tx.productVariant.updateMany({
      where: { id: item.variantId, isActive: true, stock: { gte: item.quantity } },
      data: { stock: { decrement: item.quantity } },
    });
    if (reserved.count !== 1) throw new Error("PAYMENT_REACQUIRE_UNAVAILABLE");
  }
  for (const claim of reservation.couponClaims) {
    if (claim.status !== "RELEASED") continue;
    const coupon = await tx.coupon.findUnique({ where: { id: claim.couponId } });
    if (!coupon || !coupon.isActive || (coupon.expiresAt && coupon.expiresAt <= new Date())) throw new Error("PAYMENT_REACQUIRE_UNAVAILABLE");
    const reacquired = coupon.maxUses === null
      ? await tx.coupon.updateMany({ where: { id: coupon.id, isActive: true }, data: { usedCount: { increment: 1 } } })
      : await tx.coupon.updateMany({
          where: { id: coupon.id, isActive: true, usedCount: { lt: coupon.maxUses } },
          data: { usedCount: { increment: 1 } },
        });
    if (reacquired.count !== 1) throw new Error("PAYMENT_REACQUIRE_UNAVAILABLE");
  }
  for (const claim of reservation.giftCardClaims) {
    if (claim.status !== "RELEASED") continue;
    const amount = roundMoney(Number(claim.amount));
    const reacquired = await tx.giftCard.updateMany({
      where: { id: claim.giftCardId, isActive: true, balance: { gte: amount } },
      data: { balance: { decrement: amount } },
    });
    if (reacquired.count !== 1) throw new Error("PAYMENT_REACQUIRE_UNAVAILABLE");
  }
}

async function markRefundRequired(tx: Prisma.TransactionClient, input: {
  attemptId: string;
  orderId: string;
  transactionId: string;
  channel: string;
  amountMinor: number;
  reference: string;
}): Promise<void> {
  const now = new Date();
  await tx.paymentAttempt.update({
    where: { id: input.attemptId },
    data: {
      status: "SUCCESS",
      providerTransactionId: input.transactionId,
      channel: input.channel,
      verifiedAt: now,
      paidAt: now,
    },
  });
  await tx.order.update({
    where: { id: input.orderId },
    data: { paymentStatus: "REFUND_PENDING", status: "CANCELLED", cancelledAt: now, cancelReason: "Paid after inventory reservation expired" },
  });
  await tx.paymentRefund.upsert({
    where: { idempotencyKey: `late-payment:${input.reference}` },
    create: {
      orderId: input.orderId,
      paymentAttemptId: input.attemptId,
      idempotencyKey: `late-payment:${input.reference}`,
      amountMinor: input.amountMinor,
      currency: "GHS",
      status: "REQUESTED",
      reason: "Payment succeeded after inventory could no longer be reacquired",
    },
    update: {},
  });
}

export async function finalizeVerifiedPaystackPayment(
  attemptId: string,
  transaction: PaystackTransaction,
  raceRetries = 1
): Promise<{ state: "PAID" | "ALREADY_PAID" | "REFUND_REQUIRED"; orderNumber: string }> {
  try {
    return await prisma.$transaction(async (tx) => {
    const attempt = await tx.paymentAttempt.findUnique({
      where: { id: attemptId },
      include: {
        order: true,
        reservation: { include: { items: true, couponClaims: true, giftCardClaims: true } },
      },
    });
    if (!attempt || attempt.provider !== "PAYSTACK") throw new Error("PAYMENT_ATTEMPT_NOT_FOUND");

    const validation = validatePaystackTransaction(transaction, {
      attemptId: attempt.id,
      orderId: attempt.orderId,
      orderNumber: attempt.order.orderNumber,
      reference: attempt.reference,
      expectedAmountMinor: attempt.expectedAmountMinor,
      currency: attempt.currency,
    }, getPaystackEnvironment());
    if (!validation.ok) throw new Error(`PAYSTACK_VERIFY:${validation.reason}`);

    if (["SUCCESS", "REVERSED"].includes(attempt.status) && ["PAID", "REFUND_PENDING", "REFUNDED", "REVERSED"].includes(attempt.order.paymentStatus)) {
      if (attempt.providerTransactionId !== validation.transactionId) throw new Error("PAYSTACK_TRANSACTION_CONFLICT");
      return { state: "ALREADY_PAID", orderNumber: attempt.order.orderNumber };
    }
    if (["PROCESSING", "SHIPPED", "DELIVERED"].includes(attempt.order.status)) {
      throw new Error("PAYMENT_ORDER_ALREADY_FULFILLED");
    }

    const reservation = attempt.reservation;
    if (!reservation) throw new Error("PAYMENT_RESERVATION_NOT_FOUND");
    if (attempt.order.status === "CANCELLED" || attempt.order.stockRestoredAt) {
      throw new Error("PAYMENT_REACQUIRE_UNAVAILABLE");
    }
    if (["RELEASED", "EXPIRED"].includes(reservation.status)) {
      await reacquireReleasedReservation(tx, reservation);
    } else if (reservation.status !== "ACTIVE") {
      throw new Error("PAYMENT_REACQUIRE_UNAVAILABLE");
    }

    const now = new Date();
    const reservationClaim = await tx.inventoryReservation.updateMany({
      where: { id: reservation.id, status: reservation.status },
      data: { status: "CONSUMED", consumedAt: now, releasedAt: null, releaseReason: null },
    });
    if (reservationClaim.count !== 1) throw new Error("PAYMENT_RESERVATION_RACE");
    const attemptClaim = await tx.paymentAttempt.updateMany({
      where: { id: attempt.id, status: { in: [...IN_FLIGHT_ATTEMPT_STATUSES, "FAILED", "ABANDONED", "EXPIRED"] } },
      data: {
        status: "SUCCESS",
        providerTransactionId: validation.transactionId,
        channel: validation.channel,
        verifiedAt: now,
        paidAt: now,
      },
    });
    if (attemptClaim.count !== 1) throw new Error("PAYMENT_FINALIZATION_RACE");
    await tx.couponClaim.updateMany({
      where: { reservationId: reservation.id, status: { in: ["RESERVED", "RELEASED"] } },
      data: { status: "CONSUMED", consumedAt: now, releasedAt: null },
    });
    for (const claim of reservation.giftCardClaims) {
      const card = await tx.giftCard.findUniqueOrThrow({ where: { id: claim.giftCardId } });
      await tx.giftCardTransaction.create({
        data: {
          giftCardId: claim.giftCardId,
          orderId: attempt.orderId,
          type: "REDEMPTION",
          amount: roundMoney(Number(claim.amount)),
          balanceAfter: card.balance,
          note: `Captured for ${attempt.order.orderNumber}`,
        },
      });
    }
    await tx.giftCardClaim.updateMany({
      where: { reservationId: reservation.id, status: { in: ["RESERVED", "RELEASED"] } },
      data: { status: "CONSUMED", consumedAt: now, releasedAt: null },
    });
    await tx.order.update({
      where: { id: attempt.orderId },
      data: {
        paymentStatus: "PAID",
        paymentConfirmedAt: now,
        status: attempt.order.status === "PENDING" ? "CONFIRMED" : attempt.order.status,
        paystackRef: attempt.reference,
      },
    });
    await tx.orderStatusEvent.create({
      data: {
        orderId: attempt.orderId,
        fromStatus: attempt.order.status,
        toStatus: attempt.order.status === "PENDING" ? "CONFIRMED" : attempt.order.status,
        paymentStatus: "PAID",
        actor: "PAYSTACK",
        note: `Verified Paystack ${validation.channel} payment`,
      },
    });
    await tx.outboxEvent.upsert({
      where: { dedupeKey: `online-payment-confirmed:${attempt.orderId}` },
      create: {
        orderId: attempt.orderId,
        type: "ONLINE_PAYMENT_CONFIRMATION",
        dedupeKey: `online-payment-confirmed:${attempt.orderId}`,
      },
      update: {},
    });
    return { state: "PAID", orderNumber: attempt.order.orderNumber };
    });
  } catch (error) {
    if (error instanceof Error && ["PAYMENT_RESERVATION_RACE", "PAYMENT_FINALIZATION_RACE"].includes(error.message)) {
      if (raceRetries <= 0) throw error;
      return finalizeVerifiedPaystackPayment(attemptId, transaction, raceRetries - 1);
    }
    if (!(error instanceof Error) || error.message !== "PAYMENT_REACQUIRE_UNAVAILABLE") throw error;
    return prisma.$transaction(async (tx) => {
      const attempt = await tx.paymentAttempt.findUnique({ where: { id: attemptId }, include: { order: true } });
      if (!attempt) throw new Error("PAYMENT_ATTEMPT_NOT_FOUND");
      const validation = validatePaystackTransaction(transaction, {
        attemptId: attempt.id,
        orderId: attempt.orderId,
        orderNumber: attempt.order.orderNumber,
        reference: attempt.reference,
        expectedAmountMinor: attempt.expectedAmountMinor,
        currency: attempt.currency,
      }, getPaystackEnvironment());
      if (!validation.ok) throw new Error(`PAYSTACK_VERIFY:${validation.reason}`);
      if (["SUCCESS", "REVERSED"].includes(attempt.status)) {
        if (attempt.providerTransactionId !== validation.transactionId) throw new Error("PAYSTACK_TRANSACTION_CONFLICT");
        return {
          state: ["REFUND_PENDING", "REFUNDED", "REVERSED"].includes(attempt.order.paymentStatus)
            ? "ALREADY_PAID" as const
            : "REFUND_REQUIRED" as const,
          orderNumber: attempt.order.orderNumber,
        };
      }
      await markRefundRequired(tx, {
        attemptId: attempt.id,
        orderId: attempt.orderId,
        transactionId: validation.transactionId,
        channel: validation.channel,
        amountMinor: attempt.expectedAmountMinor,
        reference: attempt.reference,
      });
      return { state: "REFUND_REQUIRED" as const, orderNumber: attempt.order.orderNumber };
    });
  }
}

export async function expirePaymentReservations(
  now = new Date(),
  limit = 50,
  verifyFn: (reference: string) => Promise<PaystackTransaction> = verifyPaystackTransaction
): Promise<number> {
  const expired = await prisma.inventoryReservation.findMany({
    where: { status: "ACTIVE", expiresAt: { lte: now } },
    select: { id: true },
    orderBy: { expiresAt: "asc" },
    take: limit,
  });
  let count = 0;
  for (const entry of expired) {
    const attempt = await prisma.paymentAttempt.findFirst({
      where: { reservationId: entry.id },
      orderBy: { createdAt: "desc" },
    });
    if (attempt && IN_FLIGHT_ATTEMPT_STATUSES.includes(attempt.status)) {
      try {
        const transaction = await verifyFn(attempt.reference);
        if (transaction.status === "success") {
          await finalizeVerifiedPaystackPayment(attempt.id, transaction);
          continue;
        }
        await reconcileUnsuccessfulPaystackAttempt(attempt.id, transaction.status);
      } catch (error) {
        // Do not release on an ambiguous provider outage: a paid transaction is
        // more costly than temporarily retaining stock. The next cron retries.
        console.error("[payments/expire] verification deferred", attempt.reference, error);
        continue;
      }
    }
    const result = await prisma.$transaction((tx) => releasePaymentReservation(tx, entry.id, "EXPIRED"));
    if (result.released) count += 1;
  }
  return count;
}

export async function reconcileUnsuccessfulPaystackAttempt(
  attemptId: string,
  providerStatus: unknown
): Promise<string> {
  const normalized = typeof providerStatus === "string" ? providerStatus.toLowerCase() : "unknown";
  const statusMap: Record<string, string> = {
    pending: "PENDING",
    ongoing: "ONGOING",
    processing: "PROCESSING",
    queued: "QUEUED",
    failed: "FAILED",
    abandoned: "ABANDONED",
    reversed: "REVERSED",
  };
  const mapped = statusMap[normalized];
  if (!mapped) return "UNKNOWN";

  await prisma.$transaction(async (tx) => {
    const attempt = await tx.paymentAttempt.findUnique({
      where: { id: attemptId },
      include: { order: true, reservation: true },
    });
    if (!attempt || attempt.status === "SUCCESS" || attempt.status === "REVERSED") return;
    if (["FAILED", "ABANDONED"].includes(mapped) && attempt.reservation) {
      await releasePaymentReservation(tx, attempt.reservation.id, mapped as "FAILED" | "ABANDONED");
      return;
    }
    if (mapped === "REVERSED") {
      if (attempt.reservation && ["PENDING", "CONFIRMED", "PROCESSING"].includes(attempt.order.status)) {
        await releasePaymentReservation(tx, attempt.reservation.id, "REVERSED");
        await tx.paymentAttempt.updateMany({
          where: { id: attempt.id, status: { not: "REVERSED" } },
          data: { status: "REVERSED", failedAt: new Date() },
        });
        await tx.order.update({
          where: { id: attempt.orderId },
          data: { paymentStatus: "REVERSED", status: "CANCELLED", cancelledAt: new Date(), cancelReason: "Paystack transaction reversed" },
        });
      } else {
        await tx.paymentAttempt.update({ where: { id: attempt.id }, data: { status: "REVERSED", failedAt: new Date() } });
        await tx.order.update({ where: { id: attempt.orderId }, data: { paymentStatus: "REVERSED" } });
      }
      return;
    }
    await tx.paymentAttempt.updateMany({
      where: { id: attempt.id, status: { in: IN_FLIGHT_ATTEMPT_STATUSES } },
      data: { status: mapped, verifiedAt: new Date() },
    });
  });
  return mapped;
}

export async function createRetryPaymentAttempt(orderId: string, idempotencyKey: string) {
  return prisma.$transaction(async (tx) => {
    const duplicate = await tx.paymentAttempt.findUnique({
      where: { orderId_idempotencyKey: { orderId, idempotencyKey } },
    });
    if (duplicate) return duplicate;
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        inventoryReservations: {
          include: { couponClaims: true, giftCardClaims: true },
          orderBy: { createdAt: "desc" },
        },
        paymentAttempts: { orderBy: { createdAt: "desc" } },
      },
    });
    if (!order || order.paymentMethod !== "paystack") throw new Error("PAYMENT_ORDER_NOT_FOUND");
    if (order.status === "CANCELLED" || order.stockRestoredAt || ["PAID", "REFUND_PENDING", "REFUNDED", "REVERSED"].includes(order.paymentStatus)) {
      throw new Error("PAYMENT_RETRY_NOT_ALLOWED");
    }
    if (order.items.some((item) => !item.variantId)) throw new Error("RESTOCK_VARIANT_MISSING");
    const activeAttempt = order.paymentAttempts.find((attempt) => IN_FLIGHT_ATTEMPT_STATUSES.includes(attempt.status));
    const activeReservation = order.inventoryReservations.find((reservation) => reservation.status === "ACTIVE");
    if (activeAttempt || activeReservation) throw new Error("PAYMENT_ATTEMPT_STILL_ACTIVE");
    if (order.paymentAttempts.some((attempt) => !["FAILED", "ABANDONED", "EXPIRED"].includes(attempt.status))) {
      throw new Error("PAYMENT_RETRY_NOT_ALLOWED");
    }

    const latestReservation = order.inventoryReservations[0];
    if (!latestReservation) throw new Error("PAYMENT_RESERVATION_NOT_FOUND");
    for (const item of order.items) {
      const reserved = await tx.productVariant.updateMany({
        where: { id: item.variantId!, isActive: true, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (reserved.count !== 1) throw new Error("PAYMENT_RETRY_STOCK_UNAVAILABLE");
    }
    for (const claim of latestReservation.couponClaims) {
      const coupon = await tx.coupon.findUnique({ where: { id: claim.couponId } });
      if (!coupon || !coupon.isActive || (coupon.expiresAt && coupon.expiresAt <= new Date())) throw new Error("PAYMENT_RETRY_COUPON_UNAVAILABLE");
      const claimed = coupon.maxUses === null
        ? await tx.coupon.updateMany({ where: { id: coupon.id, isActive: true }, data: { usedCount: { increment: 1 } } })
        : await tx.coupon.updateMany({ where: { id: coupon.id, isActive: true, usedCount: { lt: coupon.maxUses } }, data: { usedCount: { increment: 1 } } });
      if (claimed.count !== 1) throw new Error("PAYMENT_RETRY_COUPON_UNAVAILABLE");
    }
    for (const claim of latestReservation.giftCardClaims) {
      const amount = roundMoney(Number(claim.amount));
      const claimed = await tx.giftCard.updateMany({
        where: { id: claim.giftCardId, isActive: true, balance: { gte: amount } },
        data: { balance: { decrement: amount } },
      });
      if (claimed.count !== 1) throw new Error("PAYMENT_RETRY_GIFT_CARD_UNAVAILABLE");
      const card = await tx.giftCard.findUniqueOrThrow({ where: { id: claim.giftCardId } });
      await tx.giftCardTransaction.create({
        data: {
          giftCardId: claim.giftCardId,
          orderId,
          type: "RESERVATION",
          amount,
          balanceAfter: card.balance,
          note: `Reserved for payment retry on ${order.orderNumber}`,
        },
      });
    }
    const expiresAt = new Date(Date.now() + getReservationTtlMinutes() * 60_000);
    const reservation = await tx.inventoryReservation.create({
      data: {
        orderId,
        expiresAt,
        items: { create: order.items.map((item) => ({ variantId: item.variantId!, quantity: item.quantity })) },
        couponClaims: { create: latestReservation.couponClaims.map((claim) => ({ couponId: claim.couponId, orderId, discountAmount: claim.discountAmount })) },
        giftCardClaims: { create: latestReservation.giftCardClaims.map((claim) => ({ giftCardId: claim.giftCardId, orderId, amount: claim.amount })) },
      },
    });
    const attempt = await tx.paymentAttempt.create({
      data: {
        orderId,
        reservationId: reservation.id,
        reference: generatePaystackReference(),
        idempotencyKey,
        expectedAmountMinor: toMinorUnits(Number(order.total)),
        currency: "GHS",
        expiresAt,
      },
    });
    await tx.order.update({ where: { id: orderId }, data: { paymentStatus: "PENDING" } });
    return attempt;
  });
}

export async function processPaymentOutbox(limit = 20): Promise<number> {
  const now = new Date();
  const entries = await prisma.outboxEvent.findMany({
    where: {
      OR: [
        {
          status: { in: ["PENDING", "FAILED"] },
          OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }],
        },
        { status: "PROCESSING", processingAt: { lte: new Date(now.getTime() - 5 * 60_000) } },
      ],
    },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  let sent = 0;
  for (const entry of entries) {
    const claimed = await prisma.outboxEvent.updateMany({
      where: {
        id: entry.id,
        status: entry.status,
        ...(entry.status === "PROCESSING" ? { processingAt: entry.processingAt } : {}),
      },
      data: { status: "PROCESSING", processingAt: now, attempts: { increment: 1 } },
    });
    if (claimed.count !== 1) continue;
    try {
      const order = await prisma.order.findUniqueOrThrow({ where: { id: entry.orderId }, include: { items: true } });
      if (entry.type !== "ONLINE_PAYMENT_CONFIRMATION" || order.paymentStatus !== "PAID") {
        throw new Error("OUTBOX_ORDER_NOT_CONFIRMED");
      }
      const customerSent = order.email ? await sendOrderConfirmation(order) : true;
      await sendAdminOrderAlert(order);
      if (!customerSent) throw new Error("CUSTOMER_CONFIRMATION_NOT_SENT");
      await prisma.outboxEvent.update({
        where: { id: entry.id },
        data: { status: "SENT", sentAt: new Date(), processingAt: null, lastError: null },
      });
      sent += 1;
    } catch (error) {
      const delayMinutes = Math.min(60, 2 ** Math.min(entry.attempts, 5));
      await prisma.outboxEvent.update({
        where: { id: entry.id },
        data: {
          status: "FAILED",
          processingAt: null,
          lastError: error instanceof Error ? error.message.slice(0, 500) : "Unknown outbox error",
          nextAttemptAt: new Date(Date.now() + delayMinutes * 60_000),
        },
      });
    }
  }
  return sent;
}

export async function processRequestedPaymentRefunds(limit = 10): Promise<number> {
  await prisma.paymentRefund.updateMany({
    where: { status: "PROCESSING", updatedAt: { lte: new Date(Date.now() - 15 * 60_000) } },
    data: { status: "NEEDS_ATTENTION" },
  });
  const refunds = await prisma.paymentRefund.findMany({
    where: { status: "REQUESTED" },
    include: { paymentAttempt: true },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  let submitted = 0;
  for (const refund of refunds) {
    const claimed = await prisma.paymentRefund.updateMany({
      where: { id: refund.id, status: "REQUESTED" },
      data: { status: "PROCESSING" },
    });
    if (claimed.count !== 1) continue;
    try {
      const result = await initializePaystackRefund({
        reference: refund.paymentAttempt.reference,
        amountMinor: refund.amountMinor,
        note: refund.reason ?? "LAMPSI order refund",
      });
      await prisma.paymentRefund.update({
        where: { id: refund.id },
        data: { providerRefundId: result.providerRefundId, status: result.status === "processed" ? "PROCESSED" : "PENDING", processedAt: result.status === "processed" ? new Date() : null },
      });
      if (result.status === "processed") {
        await prisma.order.updateMany({ where: { id: refund.orderId, paymentStatus: "REFUND_PENDING" }, data: { paymentStatus: "REFUNDED" } });
        await prisma.paymentAttempt.updateMany({ where: { id: refund.paymentAttemptId, status: "SUCCESS" }, data: { status: "REVERSED" } });
      }
      submitted += 1;
    } catch (error) {
      console.error("[paystack/refund]", error);
      await prisma.paymentRefund.update({ where: { id: refund.id }, data: { status: "NEEDS_ATTENTION" } });
    }
  }
  return submitted;
}
