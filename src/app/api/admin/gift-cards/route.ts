import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { randomBytes } from "crypto";
import { roundMoney } from "@/lib/commerceRules";
import { z } from "zod";

function generateCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(16);
  let code = "";
  for (let index = 0; index < 16; index += 1) {
    code += chars[bytes[index] % chars.length];
    if (index === 3 || index === 7 || index === 11) code += "-";
  }
  return code;
}

export async function GET() {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const cards = await prisma.giftCard.findMany({
    orderBy: { createdAt: "desc" },
    include: { transactions: { orderBy: { createdAt: "desc" }, take: 10 } },
  });
  return NextResponse.json({ cards, total: cards.length });
}

const createSchema = z.object({
  value: z.number().positive().max(1_000_000),
  purchasedBy: z.string().email().max(255).optional(),
  expiresAt: z.string().date().optional(),
  count: z.number().int().min(1).max(50).default(1),
}).superRefine((value, context) => {
  if (value.expiresAt && new Date(`${value.expiresAt}T23:59:59.999Z`) <= new Date()) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["expiresAt"], message: "Expiry date must be in the future." });
  }
});

export async function POST(req: NextRequest) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message || "Invalid gift card data" }, { status: 400 });
  }

  const amount = roundMoney(parsed.data.value);
  const cards = [];
  for (let index = 0; index < parsed.data.count; index += 1) {
    let code = generateCode();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      if (!(await prisma.giftCard.findUnique({ where: { code } }))) break;
      code = generateCode();
    }

    const card = await prisma.$transaction(async (tx) => {
      const created = await tx.giftCard.create({
        data: {
          code,
          initialValue: amount,
          balance: amount,
          purchasedBy: parsed.data.purchasedBy?.toLowerCase() || null,
          expiresAt: parsed.data.expiresAt ? new Date(`${parsed.data.expiresAt}T23:59:59.999Z`) : null,
        },
      });
      await tx.giftCardTransaction.create({
        data: {
          giftCardId: created.id,
          type: "ISSUANCE",
          amount,
          balanceAfter: amount,
          note: `Issued by admin ${admin}`,
        },
      });
      return created;
    });
    cards.push(card);
  }

  return NextResponse.json({ ok: true, cards });
}

const patchSchema = z.object({
  id: z.string().cuid(),
  isActive: z.boolean(),
});

export async function PATCH(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid gift card update" }, { status: 400 });
  const card = await prisma.giftCard.update({
    where: { id: parsed.data.id },
    data: { isActive: parsed.data.isActive },
  });
  return NextResponse.json({ ok: true, card });
}

export async function DELETE(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = z.object({ id: z.string().cuid() }).safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid gift card" }, { status: 400 });

  const card = await prisma.giftCard.findUnique({
    where: { id: parsed.data.id },
    include: { _count: { select: { transactions: true } } },
  });
  if (!card) return NextResponse.json({ error: "Gift card not found" }, { status: 404 });

  if (card._count.transactions > 1 || Number(card.balance) !== Number(card.initialValue)) {
    await prisma.giftCard.update({ where: { id: card.id }, data: { isActive: false } });
    return NextResponse.json({ ok: true, disabled: true });
  }

  await prisma.giftCard.delete({ where: { id: card.id } });
  return NextResponse.json({ ok: true, deleted: true });
}
