import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET — return all wishlisted product IDs for the current user
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ items: [] });

  const rows = await prisma.wishlist.findMany({
    where: { userId: session.userId },
    select: { productId: true },
  });

  return NextResponse.json({ items: rows.map((r) => r.productId) });
}

// POST — add a product to wishlist
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { productId } = await req.json();
  if (!productId) return NextResponse.json({ error: "productId required" }, { status: 400 });

  await prisma.wishlist.upsert({
    where: { userId_productId: { userId: session.userId, productId } },
    create: { userId: session.userId, productId },
    update: {},
  });

  return NextResponse.json({ ok: true });
}

// DELETE — remove a product from wishlist
export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { productId } = await req.json();
  if (!productId) return NextResponse.json({ error: "productId required" }, { status: 400 });

  await prisma.wishlist.deleteMany({
    where: { userId: session.userId, productId },
  });

  return NextResponse.json({ ok: true });
}
