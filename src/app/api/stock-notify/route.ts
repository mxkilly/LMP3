import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, LIMITS, rateLimit } from "@/lib/rateLimit";
import { z } from "zod";

const schema = z.object({
  email: z.string().email().max(255),
  productId: z.string().cuid(),
  variantId: z.string().cuid().optional(),
  size: z.string().max(60).optional(),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await rateLimit(`stock-notify:${ip}`, LIMITS.stockNotify.limit, LIMITS.stockNotify.windowMs))) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid data" }, { status: 400 });

  const { email, productId, size } = parsed.data;
  const product = await prisma.product.findFirst({
    where: { id: productId, isActive: true },
    include: { variants: { where: { isActive: true }, select: { id: true, stock: true, size: true } } },
  });
  if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });

  const variant = parsed.data.variantId
    ? product.variants.find((item) => item.id === parsed.data.variantId)
    : product.variants.length === 1
      ? product.variants[0]
      : null;

  if (!variant) {
    return NextResponse.json({ error: "Choose the exact size or variant you want to track." }, { status: 400 });
  }
  if (variant.stock > 0) {
    return NextResponse.json({ error: "This variant is already in stock." }, { status: 400 });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await prisma.stockNotification.findFirst({
    where: { email: normalizedEmail, productId, variantId: variant.id },
  });

  if (existing) {
    await prisma.stockNotification.update({
      where: { id: existing.id },
      data: {
        size: size || variant.size || null,
        sentAt: null,
        processingAt: null,
        unsubscribedAt: null,
      },
    });
  } else {
    await prisma.stockNotification.create({
      data: {
        email: normalizedEmail,
        productId,
        variantId: variant.id,
        size: size || variant.size || null,
      },
    });
  }

  return NextResponse.json({ ok: true, message: "We'll email you when this exact option is back in stock." });
}
