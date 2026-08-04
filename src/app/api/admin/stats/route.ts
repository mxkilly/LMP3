import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";

export async function GET() {
  const ok = await getAdminSession();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [totalOrders, pendingOrders, totalProducts, lowStockVariants, pendingReviews, recentOrders, unfulfilledOrders, lowStockItems] =
    await Promise.all([
      prisma.order.count(),
      prisma.order.count({ where: { status: "PENDING" } }),
      prisma.product.count({ where: { isActive: true } }),
      prisma.productVariant.count({ where: { stock: { gt: 0, lte: 5 } } }),
      prisma.review.count({ where: { isApproved: false } }),
      prisma.order.findMany({
        take: 10,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          orderNumber: true,
          name: true,
          total: true,
          status: true,
          createdAt: true,
        },
      }),
      // Unfulfilled orders: PENDING or CONFIRMED, not yet shipped
      prisma.order.findMany({
        where: { status: { in: ["PENDING", "CONFIRMED", "PROCESSING"] } },
        take: 8,
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          orderNumber: true,
          name: true,
          total: true,
          status: true,
          deliveryMethod: true,
          createdAt: true,
        },
      }),
      // Low stock variants with product name
      prisma.productVariant.findMany({
        where: { stock: { gt: 0, lte: 5 }, product: { isActive: true } },
        take: 8,
        orderBy: { stock: "asc" },
        select: {
          id: true,
          stock: true,
          size: true,
          color: true,
          product: { select: { id: true, name: true, slug: true } },
        },
      }),
    ]);

  const revenueResult = await prisma.order.aggregate({
    _sum: { total: true },
    where: { paymentStatus: "PAID" },
  });

  return NextResponse.json({
    totalOrders,
    pendingOrders,
    totalProducts,
    lowStockVariants,
    pendingReviews,
    revenue: revenueResult._sum.total ?? 0,
    recentOrders,
    unfulfilledOrders,
    lowStockItems,
  });
}
