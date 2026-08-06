import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, LIMITS, rateLimit } from "@/lib/rateLimit";
import { calculateDiscount, roundMoney } from "@/lib/commerceRules";
import { formatPrice } from "@/lib/utils";

const couponSchema = z.object({ code: z.string().trim().min(1).max(40), subtotal: z.number().finite().min(0).max(10_000_000) });

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await rateLimit(`coupon:${ip}`, LIMITS.couponValidate.limit, LIMITS.couponValidate.windowMs))) return NextResponse.json({ error: "Too many coupon attempts" }, { status: 429 });
  const parsed = couponSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid coupon request" }, { status: 400 });

  const coupon = await prisma.coupon.findFirst({ where: { code: parsed.data.code.toUpperCase(), isActive: true } });
  if (!coupon) return NextResponse.json({ error: "Coupon code not found or inactive" }, { status: 404 });
  if (coupon.expiresAt && coupon.expiresAt <= new Date()) return NextResponse.json({ error: "This coupon has expired" }, { status: 400 });
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) return NextResponse.json({ error: "This coupon has reached its usage limit" }, { status: 400 });

  const subtotal = roundMoney(parsed.data.subtotal);
  const minimum = coupon.minOrder === null ? null : roundMoney(Number(coupon.minOrder));
  if (minimum !== null && subtotal < minimum) return NextResponse.json({ error: `Minimum order of ${formatPrice(minimum)} required for this coupon` }, { status: 400 });
  const discount = calculateDiscount({ type: coupon.type, value: Number(coupon.value), subtotal });
  return NextResponse.json({ ok: true, code: coupon.code, type: coupon.type, value: Number(coupon.value), discount, description: coupon.description });
}
