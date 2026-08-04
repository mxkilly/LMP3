import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";

export async function GET() {
  const ok = await getAdminSession();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const variants = await prisma.productVariant.findMany({
    orderBy: { stock: "asc" },
    include: { product: { select: { id: true, name: true } } },
  });
  return NextResponse.json({ variants });
}

export async function PATCH(req: NextRequest) {
  const ok = await getAdminSession();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const { id, stock } = body;

    if (!id || typeof stock !== "number" || !Number.isInteger(stock) || stock < 0) {
      return NextResponse.json({ error: "id (string) and stock (integer ≥ 0) are required" }, { status: 400 });
    }

    const variant = await prisma.productVariant.update({
      where: { id },
      data:  { stock },
      include: { product: { select: { id: true, name: true } } },
    });

    return NextResponse.json({ variant });
  } catch (error) {
    // P2025 = record not found in Prisma
    if ((error as { code?: string }).code === "P2025") {
      return NextResponse.json({ error: "Variant not found" }, { status: 404 });
    }
    console.error("[admin/inventory/PATCH]", error);
    return NextResponse.json({ error: "Failed to update stock" }, { status: 500 });
  }
}
