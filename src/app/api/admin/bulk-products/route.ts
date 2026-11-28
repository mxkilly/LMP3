import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { parseBoundedJsonRequest } from "@/lib/boundedJson";

const MAX_BULK_PRODUCT_BODY_BYTES = 64 * 1024;
const MAX_BULK_PRODUCT_IDS = 500;
const schema = z.object({ ids: z.array(z.string().min(1)).min(1).max(MAX_BULK_PRODUCT_IDS), action: z.enum(["activate", "deactivate", "delete"]) });
export async function POST(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = await parseBoundedJsonRequest(req, schema, {
    maxBytes: MAX_BULK_PRODUCT_BODY_BYTES,
    arrayLimits: [{ path: ["ids"], maxItems: MAX_BULK_PRODUCT_IDS }],
  });
  if (!parsed.ok) {
    if (parsed.kind === "TOO_LARGE") {
      return NextResponse.json({ error: "Bulk action data is too large." }, { status: 413 });
    }
    const error = parsed.kind === "INVALID_INPUT" ? parsed.error.errors[0]?.message : undefined;
    return NextResponse.json({ error: error || "Invalid bulk action" }, { status: 400 });
  }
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
