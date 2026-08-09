import { after, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { restoreOrderInventoryAndGiftCard } from "@/lib/orderLifecycle";
import { sendOrderRequestDecision, sendOrderStatusUpdate } from "@/lib/email";
import { sendOrderWhatsAppUpdate } from "@/lib/whatsapp";
import { sendVariantBackInStockNotifications } from "@/lib/stockNotifications";

const patchSchema = z.object({
  requestId: z.string().min(1),
  status: z.enum(["APPROVED", "REJECTED", "COMPLETED"]),
  adminNotes: z.string().trim().max(1000).optional().default(""),
});

export async function PATCH(request: NextRequest) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = patchSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0]?.message || "Invalid request update" }, { status: 400 });

  try {
    const result = await prisma.$transaction(async (tx) => {
      const entry = await tx.orderRequest.findUnique({
        where: { id: parsed.data.requestId },
        include: { order: { include: { items: true } } },
      });
      if (!entry) throw new Error("REQUEST_NOT_FOUND");
      const completingReturn = parsed.data.status === "COMPLETED";
      if (completingReturn) {
        if (entry.type !== "RETURN" || entry.status !== "APPROVED") throw new Error("REQUEST_INVALID_TRANSITION");
      } else if (entry.status !== "PENDING") {
        throw new Error("REQUEST_ALREADY_REVIEWED");
      }

      const claimed = await tx.orderRequest.updateMany({
        where: { id: entry.id, status: completingReturn ? "APPROVED" : "PENDING" },
        data: { status: parsed.data.status, adminNotes: parsed.data.adminNotes || entry.adminNotes || null },
      });
      if (claimed.count !== 1) throw new Error(completingReturn ? "REQUEST_INVALID_TRANSITION" : "REQUEST_ALREADY_REVIEWED");

      let updatedOrder = entry.order;
      let restockedVariantIds: string[] = [];
      if (parsed.data.status === "APPROVED" && entry.type === "CANCELLATION") {
        if (!["PENDING", "CONFIRMED", "PROCESSING"].includes(entry.order.status)) {
          throw new Error("CANCELLATION_NO_LONGER_ELIGIBLE");
        }
        const restoration = await restoreOrderInventoryAndGiftCard(tx, entry.order);
        restockedVariantIds = restoration.restockedVariantIds;
        updatedOrder = await tx.order.update({
          where: { id: entry.order.id },
          data: {
            status: "CANCELLED",
            ...(restoration.refundRequired
              ? { paymentStatus: "REFUND_PENDING" }
              : entry.order.paymentStatus === "PAID" && Number(entry.order.total) === 0 && Number(entry.order.giftCardAmount) > 0
                ? { paymentStatus: "REFUNDED" }
                : {}),
            cancelledAt: entry.order.cancelledAt ?? new Date(),
            cancelReason: entry.reason,
            stockRestoredAt: restoration.restoredAt,
          },
          include: { items: true },
        });
        await tx.orderStatusEvent.create({
          data: {
            orderId: entry.order.id,
            fromStatus: entry.order.status,
            toStatus: "CANCELLED",
            paymentStatus: updatedOrder.paymentStatus,
            actor: `ADMIN:${admin}`,
            note: `Approved customer cancellation request: ${entry.reason}`,
          },
        });
      }

      return { order: updatedOrder, entry, restockedVariantIds };
    });

    after(async () => {
      const tasks: Promise<unknown>[] = [
        sendOrderRequestDecision({
          email: result.order.email,
          name: result.order.name,
          orderNumber: result.order.orderNumber,
          type: result.entry.type as "CANCELLATION" | "RETURN",
          status: parsed.data.status,
          adminNotes: parsed.data.adminNotes,
        }),
      ];
      if (parsed.data.status === "APPROVED" && result.entry.type === "CANCELLATION") {
        tasks.push(sendOrderStatusUpdate(result.order), sendOrderWhatsAppUpdate(result.order));
        tasks.push(...result.restockedVariantIds.map((variantId) => sendVariantBackInStockNotifications(variantId)));
      }
      await Promise.allSettled(tasks);
    });
    return NextResponse.json({ order: result.order });
  } catch (error) {
    const messages: Record<string, [string, number]> = {
      REQUEST_NOT_FOUND: ["Request not found.", 404],
      REQUEST_ALREADY_REVIEWED: ["This request has already been reviewed.", 409],
      REQUEST_INVALID_TRANSITION: ["This request cannot move to that status.", 409],
      CANCELLATION_NO_LONGER_ELIGIBLE: ["The order has progressed and can no longer be cancelled.", 409],
      RESTOCK_VARIANT_MISSING: ["Exact variant records are missing, so stock cannot be restored safely.", 409],
    };
    if (error instanceof Error && messages[error.message]) {
      const [message, status] = messages[error.message];
      return NextResponse.json({ error: message }, { status });
    }
    console.error("[admin/order-requests]", error);
    return NextResponse.json({ error: "Unable to review request." }, { status: 500 });
  }
}
