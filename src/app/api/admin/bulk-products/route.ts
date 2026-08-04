import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const ok = await getAdminSession();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { ids, action } = await req.json();
  if (!Array.isArray(ids) || ids.length === 0) {
    return NextResponse.json({ error: "ids array required" }, { status: 400 });
  }

  if (action === "activate") {
    await prisma.product.updateMany({ where: { id: { in: ids } }, data: { isActive: true } });
    return NextResponse.json({ ok: true, message: `Activated ${ids.length} products` });
  }

  if (action === "deactivate") {
    await prisma.product.updateMany({ where: { id: { in: ids } }, data: { isActive: false } });
    return NextResponse.json({ ok: true, message: `Deactivated ${ids.length} products` });
  }

  if (action === "delete") {
    // Soft delete products with orders, hard delete the rest
    const withOrders = await prisma.orderItem.findMany({
      where: { productId: { in: ids } },
      select: { productId: true },
      distinct: ["productId"],
    });
    const protectedIds = withOrders.map((o) => o.productId);
    const deletableIds = ids.filter((id: string) => !protectedIds.includes(id));

    if (protectedIds.length > 0) {
      await prisma.product.updateMany({
        where: { id: { in: protectedIds } },
        data: { isActive: false },
      });
    }
    if (deletableIds.length > 0) {
      await prisma.product.deleteMany({ where: { id: { in: deletableIds } } });
    }

    return NextResponse.json({
      ok: true,
      message: `Deleted ${deletableIds.length}, deactivated ${protectedIds.length} (have orders)`,
    });
  }

  return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
}
