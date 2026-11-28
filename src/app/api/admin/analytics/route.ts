import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { calculateStockOpportunity } from "@/lib/productDiscovery";

export async function GET(req: NextRequest) {
  const ok = await getAdminSession();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const requestedDays = parseInt(searchParams.get("days") || "30", 10);
  const days = Number.isFinite(requestedDays) ? Math.min(365, Math.max(1, requestedDays)) : 30;
  const now = new Date();
  const since = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  const recentDemandSince = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const priorDemandSince = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

  const [
    revenueData,
    statusCounts,
    topProducts,
    recentOrders,
    productVisitGroups,
    visitorLocationGroups,
    customerLocationGroups,
    opportunityProducts,
    interactionGroups,
    trendInteractions,
    wishlistGroups,
    stockNotificationGroups,
    placedOrderItems,
  ] = await Promise.all([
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

    prisma.product.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        slug: true,
        variants: { where: { isActive: true }, select: { stock: true } },
      },
    }),

    prisma.productInteraction.groupBy({
      by: ["productId", "eventType"],
      where: { day: { gte: since }, expiresAt: { gt: now } },
      _count: { _all: true },
    }),

    prisma.productInteraction.findMany({
      where: { day: { gte: priorDemandSince }, expiresAt: { gt: now } },
      select: { productId: true, day: true, weight: true },
    }),

    prisma.wishlist.groupBy({ by: ["productId"], _count: { id: true } }),

    prisma.stockNotification.groupBy({
      by: ["productId"],
      where: { unsubscribedAt: null },
      _count: { id: true },
    }),

    prisma.orderItem.findMany({
      where: {
        order: {
          createdAt: { gte: since },
          status: { not: "CANCELLED" },
          paymentStatus: { not: "REFUNDED" },
        },
      },
      select: { productId: true, quantity: true },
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

  const interactionCounts = new Map<string, Record<string, number>>();
  for (const group of interactionGroups) {
    const counts = interactionCounts.get(group.productId) ?? {};
    counts[group.eventType] = group._count._all;
    interactionCounts.set(group.productId, counts);
  }
  const recentDemand = new Map<string, number>();
  const priorDemand = new Map<string, number>();
  for (const interaction of trendInteractions) {
    const target = interaction.day >= recentDemandSince ? recentDemand : priorDemand;
    target.set(interaction.productId, (target.get(interaction.productId) ?? 0) + interaction.weight);
  }
  const wishlistCounts = new Map(wishlistGroups.map((group) => [group.productId, group._count.id]));
  const stockNotificationCounts = new Map(stockNotificationGroups.map((group) => [group.productId, group._count.id]));
  const placedUnits = new Map<string, number>();
  for (const item of placedOrderItems) {
    placedUnits.set(item.productId, (placedUnits.get(item.productId) ?? 0) + item.quantity);
  }
  const priorityRank = { HIGH: 0, MEDIUM: 1, WATCH: 2 } as const;
  const stockOpportunities = opportunityProducts.map((product) => {
    const counts = interactionCounts.get(product.id) ?? {};
    const stock = product.variants.reduce((sum, variant) => sum + Math.max(0, variant.stock), 0);
    const currentWishlistCount = wishlistCounts.get(product.id) ?? 0;
    const stockNotificationCount = stockNotificationCounts.get(product.id) ?? 0;
    const metrics = calculateStockOpportunity({
      stock,
      views: counts.PRODUCT_VIEW ?? 0,
      clicks: counts.PRODUCT_CLICK ?? 0,
      wishlistAdds: counts.WISHLIST_ADD ?? 0,
      currentWishlistCount,
      notifyMe: counts.NOTIFY_ME ?? 0,
      stockNotificationCount,
      quickAdds: counts.QUICK_ADD ?? 0,
      addToBags: counts.ADD_TO_BAG ?? 0,
      shares: counts.SHARE ?? 0,
      sizeFinderUses: counts.SIZE_FINDER ?? 0,
      placedOrderUnits: placedUnits.get(product.id) ?? 0,
      recentDemandPoints: recentDemand.get(product.id) ?? 0,
      priorDemandPoints: priorDemand.get(product.id) ?? 0,
    });
    return {
      productId: product.id,
      name: product.name,
      slug: product.slug,
      stock,
      views: counts.PRODUCT_VIEW ?? 0,
      placedOrderUnits: placedUnits.get(product.id) ?? 0,
      currentWishlistCount,
      stockNotificationCount,
      ...metrics,
    };
  }).filter((item) => item.demandPoints > 0 || item.stock <= 5)
    .sort((left, right) => priorityRank[left.priority] - priorityRank[right.priority] || right.score - left.score)
    .slice(0, 20);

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
    stockOpportunities,
    recentOrders,
  });
}
