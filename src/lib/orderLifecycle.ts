import type { Prisma } from "@prisma/client";
import { roundMoney } from "@/lib/commerceRules";
import { releasePaymentReservation } from "@/lib/paymentLifecycle";

type OrderForCancellation = {
  id: string;
  orderNumber: string;
  giftCardCode: string | null;
  giftCardAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  total: number;
  stockRestoredAt: Date | null;
  items: Array<{ variantId: string | null; quantity: number }>;
};

export type InventoryRestorationResult = {
  restoredAt: Date;
  restockedVariantIds: string[];
  refundRequired: boolean;
};

export async function restoreOrderInventoryAndGiftCard(
  tx: Prisma.TransactionClient,
  order: OrderForCancellation
): Promise<InventoryRestorationResult> {
  if (order.stockRestoredAt) {
    return { restoredAt: order.stockRestoredAt, restockedVariantIds: [], refundRequired: false };
  }

  // Claim the restoration atomically. Concurrent cancellation requests then
  // cannot increment the same stock or gift-card balance twice.
  const restoredAt = new Date();
  const claimed = await tx.order.updateMany({
    where: { id: order.id, stockRestoredAt: null },
    data: { stockRestoredAt: restoredAt },
  });
  if (claimed.count !== 1) {
    const current = await tx.order.findUnique({
      where: { id: order.id },
      select: { stockRestoredAt: true },
    });
    if (current?.stockRestoredAt) {
      return { restoredAt: current.stockRestoredAt, restockedVariantIds: [], refundRequired: false };
    }
    throw new Error("RESTOCK_ALREADY_IN_PROGRESS");
  }

  const reservation = await tx.inventoryReservation.findFirst({
    where: { orderId: order.id },
    orderBy: { createdAt: "desc" },
  });
  if (reservation) {
    const released = await releasePaymentReservation(tx, reservation.id, "CANCELLED");
    let refundRequired = false;
    if (order.paymentMethod === "paystack" && order.paymentStatus === "PAID" && Number(order.total) > 0) {
      const paidAttempt = await tx.paymentAttempt.findFirst({
        where: { orderId: order.id, status: "SUCCESS" },
        orderBy: { paidAt: "desc" },
      });
      if (!paidAttempt) throw new Error("PAYMENT_ATTEMPT_NOT_FOUND");
      await tx.paymentRefund.upsert({
        where: { idempotencyKey: `order-cancellation:${order.id}` },
        create: {
          orderId: order.id,
          paymentAttemptId: paidAttempt.id,
          idempotencyKey: `order-cancellation:${order.id}`,
          amountMinor: paidAttempt.expectedAmountMinor,
          currency: "GHS",
          status: "REQUESTED",
          reason: "Paid order cancelled before fulfillment",
        },
        update: {},
      });
      refundRequired = true;
    }
    return { restoredAt, restockedVariantIds: released.restockedVariantIds, refundRequired };
  }

  if (order.items.some((item) => !item.variantId)) {
    throw new Error("RESTOCK_VARIANT_MISSING");
  }

  const restockedVariantIds = new Set<string>();
  for (const item of order.items) {
    const current = await tx.productVariant.findUnique({
      where: { id: item.variantId! },
      select: { stock: true },
    });
    if (!current) throw new Error("RESTOCK_VARIANT_MISSING");

    const restored = await tx.productVariant.updateMany({
      where: { id: item.variantId! },
      data: { stock: { increment: item.quantity } },
    });
    if (restored.count !== 1) throw new Error("RESTOCK_VARIANT_MISSING");
    if (current.stock === 0 && item.quantity > 0) restockedVariantIds.add(item.variantId!);
  }

  const giftCardAmount = roundMoney(Number(order.giftCardAmount || 0));
  if (giftCardAmount > 0 && order.giftCardCode) {
    const [giftCard, priorRefund] = await Promise.all([
      tx.giftCard.findUnique({ where: { code: order.giftCardCode } }),
      tx.giftCardTransaction.findFirst({ where: { orderId: order.id, type: "REFUND" } }),
    ]);
    if (giftCard && !priorRefund) {
      const updated = await tx.giftCard.update({
        where: { id: giftCard.id },
        data: { balance: { increment: giftCardAmount }, isActive: true },
      });
      await tx.giftCardTransaction.create({
        data: {
          giftCardId: giftCard.id,
          orderId: order.id,
          type: "REFUND",
          amount: giftCardAmount,
          balanceAfter: roundMoney(Number(updated.balance)),
          note: `Order ${order.orderNumber} cancelled`,
        },
      });
    }
  }

  return { restoredAt, restockedVariantIds: [...restockedVariantIds], refundRequired: false };
}
