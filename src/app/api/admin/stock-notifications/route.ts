import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { sendVariantBackInStockNotifications } from "@/lib/stockNotifications";
import { z } from "zod";

export async function GET() {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const notifications = await prisma.stockNotification.findMany({
    orderBy: { createdAt: "desc" },
  });
  const productIds = [...new Set(notifications.map((notification) => notification.productId))];
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true, name: true, slug: true },
  });
  const productMap = Object.fromEntries(products.map((product) => [product.id, product]));
  const result = notifications.map((notification) => ({
    ...notification,
    product: productMap[notification.productId] ?? null,
  }));
  const byProduct = productIds.map((productId) => ({
    product: productMap[productId],
    count: notifications.filter((notification) => notification.productId === productId && !notification.sentAt && !notification.unsubscribedAt).length,
    notifications: result.filter((notification) => notification.productId === productId),
  }));

  return NextResponse.json({ notifications: result, byProduct, total: notifications.length });
}

const sendSchema = z.object({
  productId: z.string().cuid(),
  variantId: z.string().cuid().optional(),
});

export async function POST(req: NextRequest) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = sendSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "productId is required" }, { status: 400 });

  const variants = await prisma.productVariant.findMany({
    where: {
      productId: parsed.data.productId,
      isActive: true,
      stock: { gt: 0 },
      ...(parsed.data.variantId ? { id: parsed.data.variantId } : {}),
    },
    select: { id: true },
  });

  let attempted = 0;
  let sent = 0;
  for (const variant of variants) {
    const result = await sendVariantBackInStockNotifications(variant.id);
    attempted += result.attempted;
    sent += result.sent;
  }

  return NextResponse.json({ ok: true, attempted, sent });
}

export async function DELETE(req: NextRequest) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = z.object({ id: z.string().cuid() }).safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid subscription" }, { status: 400 });
  await prisma.stockNotification.update({
    where: { id: parsed.data.id },
    data: { unsubscribedAt: new Date() },
  });
  return NextResponse.json({ ok: true });
}
