import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { verifyOrderAccessToken } from "@/lib/orderAccess";
import { prisma } from "@/lib/prisma";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ orderNumber: string }> }
) {
  try {
    const { orderNumber } = await params;
    const order = await prisma.order.findUnique({
      where: { orderNumber },
      select: {
        id: true,
        orderNumber: true,
        userId: true,
        name: true,
        phone: true,
        address: true,
        city: true,
        region: true,
        subtotal: true,
        discount: true,
        deliveryFee: true,
        giftCardCode: true,
        giftCardAmount: true,
        total: true,
        paymentMethod: true,
        paymentStatus: true,
        deliveryMethod: true,
        status: true,
        trackingNumber: true,
        notes: true,
        cancelReason: true,
        createdAt: true,
        updatedAt: true,
        items: {
          select: {
            id: true,
            productId: true,
            name: true,
            price: true,
            size: true,
            color: true,
            quantity: true,
            imageUrl: true,
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const session = await getSession();
    const token = req.nextUrl.searchParams.get("access");
    const hasPrivateAccess =
      verifyOrderAccessToken(orderNumber, token) ||
      Boolean(session?.userId && order.userId === session.userId);

    if (!hasPrivateAccess) {
      return NextResponse.json({
        order: {
          orderNumber: order.orderNumber,
          status: order.status,
          trackingNumber: order.trackingNumber,
          createdAt: order.createdAt,
          updatedAt: order.updatedAt,
          limited: true,
        },
      });
    }

    const { userId: _userId, ...safeOrder } = order;
    void _userId;
    return NextResponse.json({ order: { ...safeOrder, limited: false } });
  } catch (error) {
    console.error("[orders/get]", error);
    return NextResponse.json(
      { error: "Failed to fetch order" },
      { status: 500 }
    );
  }
}
