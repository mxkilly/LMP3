import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";

const schema = z.object({ ids: z.array(z.string().min(1)).min(1).max(500), action: z.enum(["activate", "deactivate", "delete"]) });
export async function POST(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0]?.message || "Invalid bulk action" }, { status: 400 });
  const ids = [...new Set(parsed.data.ids)];
  if (parsed.data.action === "activate" || parsed.data.action === "deactivate") {
    const result = await prisma.product.updateMany({ where: { id: { in: ids } }, data: { isActive: parsed.data.action === "activate" } });
    return NextResponse.json({ ok: true, message: `${parsed.data.action === "activate" ? "Activated" : "Deactivated"} ${result.count} products` });
  }
  const withOrders = await prisma.orderItem.findMany({ where: { productId: { in: ids } }, select: { productId: true }, distinct: ["productId"] });
  const protectedIds = new Set(withOrders.map((entry) => entry.productId));
  const deletableIds = ids.filter((id) => !protectedIds.has(id));
  await prisma.$transaction([
    prisma.product.updateMany({ where: { id: { in: [...protectedIds] } }, data: { isActive: false } }),
    prisma.product.deleteMany({ where: { id: { in: deletableIds } } }),
  ]);
  return NextResponse.json({ ok: true, message: `Deleted ${deletableIds.length}; deactivated ${protectedIds.size} with order history.` });
}
