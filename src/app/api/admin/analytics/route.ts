import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const ok = await getAdminSession();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const requestedDays = parseInt(searchParams.get("days") || "30", 10);
  const days = Number.isFinite(requestedDays) ? Math.min(365, Math.max(1, requestedDays)) : 30;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [revenueData, statusCounts, topProducts, recentOrders, productVisitGroups, visitorLocationGroups, customerLocationGroups] = await Promise.all([
    // Daily revenue for chart
    prisma.order.findMany({
      where: { createdAt: { gte: since }, paymentStatus: "PAID" },
      select: { total: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    }),

    // Orders by status
    prisma.order.groupBy({
      by: ["status"],
      _count: { status: true },
    }),

    // Top products by revenue
    prisma.orderItem.groupBy({
      by: ["productId", "name"],
      _sum: { price: true },
      _count: { id: true },
      orderBy: { _sum: { price: "desc" } },
      take: 10,
    }),

    // Recent 7 orders
    prisma.order.findMany({
      take: 7,
      orderBy: { createdAt: "desc" },
      select: {
        id: true, orderNumber: true, name: true,
        total: true, status: true, createdAt: true,
      },
    }),

    prisma.productVisit.groupBy({
      by: ["productId"],
      where: { day: { gte: since } },
      _sum: { count: true },
      orderBy: { _sum: { count: "desc" } },
      take: 10,
    }),

    prisma.visitorLocation.groupBy({
      by: ["country", "city"],
      where: { day: { gte: since } },
      _sum: { count: true },
      orderBy: { _sum: { count: "desc" } },
      take: 10,
    }),

    prisma.order.groupBy({
      by: ["region", "city"],
      _count: { id: true },
      orderBy: { _count: { id: "desc" } },
      take: 10,
    }),
  ]);

  const viewedProductIds = productVisitGroups.map((entry) => entry.productId);
  const viewedProducts = viewedProductIds.length
    ? await prisma.product.findMany({ where: { id: { in: viewedProductIds } }, select: { id: true, name: true, slug: true } })
    : [];
  const viewedProductById = new Map(viewedProducts.map((product) => [product.id, product]));

  // Build daily buckets
  const buckets: Record<string, number> = {};
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    buckets[key] = 0;
  }
  for (const o of revenueData) {
    const key = o.createdAt.toISOString().slice(0, 10);
    if (key in buckets) buckets[key] += o.total;
  }
  const dailyRevenue = Object.entries(buckets).map(([date, revenue]) => ({ date, revenue }));

  const totalRevenue = revenueData.reduce((sum, o) => sum + o.total, 0);

  return NextResponse.json({
    totalRevenue,
    dailyRevenue,
    statusCounts: statusCounts.map((s) => ({ status: s.status, count: s._count.status })),
    topProducts: topProducts.map((p) => ({
      productId: p.productId,
      name: p.name,
      revenue: p._sum.price ?? 0,
      orders: p._count.id,
    })),
    mostViewedProducts: productVisitGroups.flatMap((entry) => {
      const product = viewedProductById.get(entry.productId);
      return product ? [{ productId: product.id, name: product.name, slug: product.slug, views: entry._sum.count ?? 0 }] : [];
    }),
    visitorLocations: visitorLocationGroups.map((entry) => ({
      country: entry.country,
      city: entry.city,
      visits: entry._sum.count ?? 0,
    })),
    customerLocations: customerLocationGroups.map((entry) => ({
      region: entry.region || "Unknown",
      city: entry.city || "Unknown",
      customers: entry._count.id,
    })),
    recentOrders,
  });
}
