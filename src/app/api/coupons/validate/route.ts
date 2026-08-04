import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, LIMITS, rateLimit } from "@/lib/rateLimit";

const couponSchema = z.object({
  code: z.string().trim().min(1).max(40),
  subtotal: z.number().finite().min(0).max(10_000_000),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await rateLimit(`coupon:${ip}`, LIMITS.couponValidate.limit, LIMITS.couponValidate.windowMs))) {
    return NextResponse.json({ error: "Too many coupon attempts" }, { status: 429 });
  }

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const parsed = couponSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid coupon request" }, { status: 400 });

  const coupon = await prisma.coupon.findUnique({
    where: { code: parsed.data.code.toUpperCase(), isActive: true },
  });

  if (!coupon) {
    return NextResponse.json({ error: "Coupon code not found or expired" }, { status: 404 });
  }

  const now = new Date();
  if (coupon.expiresAt && coupon.expiresAt < now) {
    return NextResponse.json({ error: "This coupon has expired" }, { status: 400 });
  }
  if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) {
    return NextResponse.json({ error: "This coupon has reached its usage limit" }, { status: 400 });
  }

  const orderSubtotal = parsed.data.subtotal;
  if (coupon.minOrder && orderSubtotal < coupon.minOrder) {
    return NextResponse.json(
      { error: `Minimum order of GH₵${coupon.minOrder.toFixed(2)} required for this coupon` },
      { status: 400 }
    );
  }

  const discount =
    coupon.type === "PERCENTAGE"
      ? Math.min((orderSubtotal * coupon.value) / 100, orderSubtotal)
      : Math.min(coupon.value, orderSubtotal);

  return NextResponse.json({
    ok: true,
    code: coupon.code,
    type: coupon.type,
    value: coupon.value,
    discount,
    description: coupon.description,
  });
}
