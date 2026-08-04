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

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid data" }, { status: 400 });

  const { email, productId, variantId, size } = parsed.data;

  const product = await prisma.product.findFirst({
    where: { id: productId, isActive: true },
    select: { id: true },
  });
  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  if (variantId) {
    const variant = await prisma.productVariant.findFirst({
      where: { id: variantId, productId },
      select: { id: true },
    });
    if (!variant) return NextResponse.json({ error: "Product variant not found" }, { status: 404 });
  }

  try {
    const normalizedEmail = email.toLowerCase();
    const existingNotification = await prisma.stockNotification.findFirst({
      where: { email: normalizedEmail, productId, variantId: variantId ?? null },
    });
    if (!existingNotification) {
      await prisma.stockNotification.create({
        data: {
          email: normalizedEmail,
          productId,
          variantId: variantId ?? null,
          size: size ?? null,
        },
      });
    }
  } catch (error) {
    console.error("[stock-notify]", error);
    return NextResponse.json({ error: "Unable to save notification" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, message: "We'll notify you when this item is back in stock." });
}
