import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { randomBytes } from "crypto";

function generateCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const bytes = randomBytes(16);
  for (let i = 0; i < 16; i++) {
    code += chars[bytes[i] % chars.length];
    if (i === 3 || i === 7 || i === 11) code += "-";
  }
  return code;
}

export async function GET() {
  const ok = await getAdminSession();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const cards = await prisma.giftCard.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ cards, total: cards.length });
}

export async function POST(req: NextRequest) {
  const ok = await getAdminSession();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { value, purchasedBy, expiresAt, count = 1 } = await req.json();
  if (!value || isNaN(Number(value)) || Number(value) <= 0) {
    return NextResponse.json({ error: "Valid value required" }, { status: 400 });
  }

  const qty = Math.min(Math.max(1, parseInt(count) || 1), 50);
  const cards = [];

  for (let i = 0; i < qty; i++) {
    let code = generateCode();
    // Retry if collision (very rare but possible)
    let attempts = 0;
    while (attempts < 5) {
      const exists = await prisma.giftCard.findUnique({ where: { code } });
      if (!exists) break;
      code = generateCode();
      attempts++;
    }
    const card = await prisma.giftCard.create({
      data: {
        code,
        initialValue: Number(value),
        balance: Number(value),
        purchasedBy: purchasedBy || null,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      },
    });
    cards.push(card);
  }

  return NextResponse.json({ ok: true, cards });
}

export async function PATCH(req: NextRequest) {
  const ok = await getAdminSession();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, isActive } = await req.json();
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const card = await prisma.giftCard.update({
    where: { id },
    data: { isActive },
  });
  return NextResponse.json({ ok: true, card });
}

export async function DELETE(req: NextRequest) {
  const ok = await getAdminSession();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await req.json();
  await prisma.giftCard.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
