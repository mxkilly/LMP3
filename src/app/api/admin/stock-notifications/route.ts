import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { sendBackInStockEmail } from "@/lib/email";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://lampsi.com";

export async function GET() {
  const ok = await getAdminSession();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const notifications = await prisma.stockNotification.findMany({
    orderBy: { createdAt: "desc" },
  });

  // Attach product names
  const productIds = [...new Set(notifications.map((n) => n.productId))];
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true, name: true, slug: true },
  });
  const productMap = Object.fromEntries(products.map((p) => [p.id, p]));

  const result = notifications.map((n) => ({
    ...n,
    product: productMap[n.productId] ?? null,
  }));

  // Group by product for summary
  const byProduct = productIds.map((pid) => ({
    product: productMap[pid],
    count: notifications.filter((n) => n.productId === pid).length,
    notifications: result.filter((n) => n.productId === pid),
  }));

  return NextResponse.json({ notifications: result, byProduct, total: notifications.length });
}

// POST — trigger notification emails for a specific product
export async function POST(req: NextRequest) {
  const ok = await getAdminSession();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { productId } = await req.json();
  if (!productId) return NextResponse.json({ error: "productId required" }, { status: 400 });

  const [product, subscribers] = await Promise.all([
    prisma.product.findUnique({ where: { id: productId }, select: { id: true, name: true, slug: true } }),
    prisma.stockNotification.findMany({ where: { productId } }),
  ]);

  if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });
  if (subscribers.length === 0) return NextResponse.json({ ok: true, sent: 0, message: "No subscribers" });

  const productUrl = `${SITE_URL}/product/${product.slug}`;
  let sent = 0;
  const errors: string[] = [];

  for (const sub of subscribers) {
    try {
      const success = await sendBackInStockEmail({
        to: sub.email,
        productName: product.name,
        productUrl,
        size: sub.size,
      });
      if (success) {
        sent++;
        // Delete the notification after sending so they don't get emailed again
        await prisma.stockNotification.delete({ where: { id: sub.id } }).catch(() => {});
      }
    } catch {
      errors.push(sub.email);
    }
  }

  return NextResponse.json({
    ok: true,
    sent,
    total: subscribers.length,
    errors,
    message: `Sent ${sent}/${subscribers.length} notifications for "${product.name}"`,
  });
}

// DELETE — remove a single notification subscription
export async function DELETE(req: NextRequest) {
  const ok = await getAdminSession();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await req.json();
  await prisma.stockNotification.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
