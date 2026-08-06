import { after, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { sendVariantBackInStockNotifications } from "@/lib/stockNotifications";
import { z } from "zod";

export async function GET() {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const variants = await prisma.productVariant.findMany({
    where: { isActive: true },
    orderBy: { stock: "asc" },
    include: { product: { select: { id: true, name: true } } },
  });
  return NextResponse.json({ variants });
}

const patchSchema = z.object({
  id: z.string().cuid(),
  stock: z.number().int().min(0).max(999_999),
});

export async function PATCH(req: NextRequest) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "id and a non-negative integer stock value are required" }, { status: 400 });
  }

  try {
    const previous = await prisma.productVariant.findUnique({
      where: { id: parsed.data.id },
      select: { stock: true, isActive: true },
    });
    if (!previous || !previous.isActive) return NextResponse.json({ error: "Active variant not found" }, { status: 404 });

    const variant = await prisma.productVariant.update({
      where: { id: parsed.data.id },
      data: { stock: parsed.data.stock },
      include: { product: { select: { id: true, name: true } } },
    });

    if (previous.stock === 0 && variant.stock > 0) {
      after(() => sendVariantBackInStockNotifications(variant.id));
    }

    return NextResponse.json({ variant });
  } catch (error) {
    console.error("[admin/inventory/PATCH]", error);
    return NextResponse.json({ error: "Failed to update stock" }, { status: 500 });
  }
}
