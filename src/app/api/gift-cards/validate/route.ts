import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, LIMITS, rateLimit } from "@/lib/rateLimit";
import { roundMoney } from "@/lib/commerceRules";
import { z } from "zod";

const schema = z.object({
  code: z.string().trim().min(4).max(80),
  amount: z.number().min(0).max(1_000_000),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await rateLimit(`gift-card:${ip}`, LIMITS.giftCardValidate.limit, LIMITS.giftCardValidate.windowMs))) {
    return NextResponse.json({ error: "Too many attempts. Please wait." }, { status: 429 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid gift card code." }, { status: 400 });
  }

  const code = parsed.data.code.toUpperCase().replace(/\s+/g, "");
  const giftCard = await prisma.giftCard.findUnique({ where: { code } });
  if (!giftCard || !giftCard.isActive) {
    return NextResponse.json({ error: "Gift card not found." }, { status: 404 });
  }
  if (giftCard.expiresAt && giftCard.expiresAt <= new Date()) {
    return NextResponse.json({ error: "This gift card has expired." }, { status: 400 });
  }

  const balance = roundMoney(Number(giftCard.balance));
  if (balance <= 0) {
    return NextResponse.json({ error: "This gift card has no remaining balance." }, { status: 400 });
  }

  return NextResponse.json({
    valid: true,
    balance,
    applied: roundMoney(Math.min(balance, parsed.data.amount)),
    expiresAt: giftCard.expiresAt,
  });
}
