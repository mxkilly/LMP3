import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ orderNumber: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { orderNumber } = await params;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { email: true },
  });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const order = await prisma.order.findFirst({
    where: {
      orderNumber,
      OR: [
        { userId: session.userId },
        // Preserve access to legacy guest orders created with the account email.
        { email: user.email },
      ],
    },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      paymentStatus: true,
      paymentMethod: true,
      deliveryMethod: true,
      name: true,
      email: true,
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
      couponCode: true,
      trackingNumber: true,
      cancelReason: true,
      notes: true,
      createdAt: true,
      requests: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          type: true,
          reason: true,
          details: true,
          status: true,
          adminNotes: true,
          createdAt: true,
        },
      },
      statusEvents: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          fromStatus: true,
          toStatus: true,
          paymentStatus: true,
          note: true,
          createdAt: true,
        },
      },
      items: {
        select: {
          id: true,
          name: true,
          price: true,
          quantity: true,
          size: true,
          color: true,
          imageUrl: true,
        },
      },
    },
  });

  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  return NextResponse.json({ order });
}
