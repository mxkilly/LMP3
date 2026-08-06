import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyStockUnsubscribeToken } from "@/lib/subscriptionAccess";

export async function GET(req: NextRequest) {
  const token = new URL(req.url).searchParams.get("token");
  const payload = token ? verifyStockUnsubscribeToken(token) : null;
  if (!payload) {
    return new NextResponse("Invalid unsubscribe link.", { status: 400 });
  }

  await prisma.stockNotification.updateMany({
    where: {
      email: payload.email,
      productId: payload.productId,
      variantId: payload.variantId,
    },
    data: { unsubscribedAt: new Date() },
  });

  return new NextResponse(
    "You have been unsubscribed from this back-in-stock alert. You may close this page.",
    { headers: { "Content-Type": "text/plain; charset=utf-8" } }
  );
}
