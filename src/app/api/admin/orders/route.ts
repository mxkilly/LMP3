import { after, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import {
  canTransitionOrder,
  canTransitionPayment,
  isOrderStatus,
  isPaymentStatus,
  type OrderStatus,
  type PaymentStatus,
} from "@/lib/commerceRules";
import { restoreOrderInventoryAndGiftCard } from "@/lib/orderLifecycle";
import { sendOrderStatusUpdate } from "@/lib/email";
import { sendOrderWhatsAppUpdate } from "@/lib/whatsapp";
import { sendVariantBackInStockNotifications } from "@/lib/stockNotifications";

const patchSchema = z.object({
  id: z.string().min(1),
  status: z.string().optional(),
  paymentStatus: z.string().optional(),
  trackingNumber: z.string().trim().max(120).nullable().optional(),
  adminNotes: z.string().trim().max(1000).nullable().optional(),
  cancelReason: z.string().trim().max(500).nullable().optional(),
});

export async function GET(req: NextRequest) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
  const requestedStatus = searchParams.get("status");
  if (requestedStatus && !isOrderStatus(requestedStatus)) {
    return NextResponse.json({ error: "Invalid order status filter" }, { status: 400 });
  }
  const where = requestedStatus ? { status: requestedStatus } : {};
  const limit = 20;
  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        items: true,
        requests: { orderBy: { createdAt: "desc" } },
        statusEvents: { orderBy: { createdAt: "desc" }, take: 20 },
      },
    }),
    prisma.order.count({ where }),
  ]);
  return NextResponse.json({ orders, total });
}

export async function PATCH(req: NextRequest) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0]?.message || "Invalid order update" }, { status: 400 });

  const data = parsed.data;
  if (data.status !== undefined && !isOrderStatus(data.status)) return NextResponse.json({ error: "Invalid order status" }, { status: 400 });
  if (data.paymentStatus !== undefined && !isPaymentStatus(data.paymentStatus)) return NextResponse.json({ error: "Invalid payment status" }, { status: 400 });

  const existing = await prisma.order.findUnique({ where: { id: data.id }, include: { items: true } });
  if (!existing) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (data.paymentStatus !== undefined && existing.paymentMethod === "paystack") {
    return NextResponse.json({ error: "Paystack payment status is managed by verified provider events and refunds." }, { status: 409 });
  }

  const currentStatus = existing.status as OrderStatus;
  const nextStatus = (data.status ?? existing.status) as OrderStatus;
  const currentPayment = existing.paymentStatus as PaymentStatus;
  const giftCardOnlyRefund =
    nextStatus === "CANCELLED" &&
    currentStatus !== "CANCELLED" &&
    currentPayment === "PAID" &&
    Number(existing.total) === 0 &&
    Number(existing.giftCardAmount) > 0;
  const nextPayment = (data.paymentStatus ?? (giftCardOnlyRefund ? "REFUNDED" : existing.paymentStatus)) as PaymentStatus;
  if (data.status && !canTransitionOrder(currentStatus, nextStatus)) return NextResponse.json({ error: `Order cannot move from ${currentStatus} to ${nextStatus}.` }, { status: 409 });
  if (data.paymentStatus && !canTransitionPayment(currentPayment, nextPayment)) return NextResponse.json({ error: `Payment cannot move from ${currentPayment} to ${nextPayment}.` }, { status: 409 });
  if (nextStatus === "CANCELLED" && currentStatus !== "CANCELLED" && !data.cancelReason?.trim()) {
    return NextResponse.json({ error: "Enter a cancellation reason before cancelling the order." }, { status: 400 });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      let stockRestoredAt = existing.stockRestoredAt;
      let restockedVariantIds: string[] = [];
      let refundRequired = false;
      if (nextStatus === "CANCELLED" && currentStatus !== "CANCELLED") {
        const restoration = await restoreOrderInventoryAndGiftCard(tx, existing);
        stockRestoredAt = restoration.restoredAt;
        restockedVariantIds = restoration.restockedVariantIds;
        refundRequired = restoration.refundRequired;
      }

      const effectivePaymentStatus = refundRequired ? "REFUND_PENDING" : nextPayment;

      const updated = await tx.order.update({
        where: { id: data.id },
        data: {
          ...(data.status !== undefined && { status: nextStatus }),
          ...((data.paymentStatus !== undefined || giftCardOnlyRefund || refundRequired) && { paymentStatus: effectivePaymentStatus }),
          ...(data.trackingNumber !== undefined && { trackingNumber: data.trackingNumber || null }),
          ...(data.adminNotes !== undefined && { adminNotes: data.adminNotes || null }),
          ...(nextStatus === "CANCELLED" && {
            cancelledAt: existing.cancelledAt ?? new Date(),
            cancelReason: data.cancelReason || existing.cancelReason || "Cancelled by administrator",
            stockRestoredAt,
          }),
        },
        include: { items: true },
      });

      if (data.status !== undefined || data.paymentStatus !== undefined || giftCardOnlyRefund) {
        await tx.orderStatusEvent.create({
          data: {
            orderId: existing.id,
            fromStatus: data.status !== undefined ? currentStatus : null,
            toStatus: nextStatus,
            paymentStatus: data.paymentStatus !== undefined || giftCardOnlyRefund || refundRequired ? effectivePaymentStatus : null,
            actor: `ADMIN:${admin}`,
            note: data.cancelReason || data.adminNotes || null,
          },
        });
      }
      return { order: updated, restockedVariantIds };
    });

    if (
      data.status !== undefined || data.paymentStatus !== undefined || giftCardOnlyRefund ||
      data.trackingNumber !== undefined || result.restockedVariantIds.length > 0
    ) {
      after(async () => {
        const tasks: Promise<unknown>[] = [];
        if (data.status !== undefined || data.paymentStatus !== undefined || giftCardOnlyRefund || data.trackingNumber !== undefined) {
          tasks.push(
            result.order.email ? sendOrderStatusUpdate(result.order) : Promise.resolve(false),
            sendOrderWhatsAppUpdate(result.order)
          );
        }
        tasks.push(...result.restockedVariantIds.map((variantId) => sendVariantBackInStockNotifications(variantId)));
        await Promise.allSettled(tasks);
      });
    }
    return NextResponse.json({ order: result.order });
  } catch (error) {
    if (error instanceof Error && error.message === "RESTOCK_VARIANT_MISSING") {
      return NextResponse.json({ error: "Exact variant records are missing, so stock cannot be restored safely." }, { status: 409 });
    }
    console.error("[admin/orders/PATCH]", error);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
