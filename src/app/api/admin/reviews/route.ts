import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { z } from "zod";

async function requireAdmin() {
  const ok = await getAdminSession();
  return !!ok;
}

const adminReviewSchema = z.object({
  productId: z.string().cuid(),
  name: z.string().trim().min(2).max(80),
  title: z.string().trim().max(160).optional().transform((value) => value || null),
  body: z.string().trim().min(10).max(1_000),
  rating: z.number().int().min(1).max(5),
  isApproved: z.boolean().optional().default(true),
});

/** GET /api/admin/reviews[?approved=false&productId=xxx] */
export async function GET(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const approvedParam = searchParams.get("approved");
  const productId     = searchParams.get("productId") ?? undefined;

  const where: Record<string, unknown> = {};
  if (approvedParam !== null) where.isApproved = approvedParam !== "false";
  if (productId)              where.productId  = productId;

  const reviews = await prisma.review.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { product: { select: { id: true, name: true, slug: true } } },
  });

  return NextResponse.json({ reviews });
}

/** POST /api/admin/reviews — staff-created review, published by default. */
export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = adminReviewSchema.parse(await req.json());
    const product = await prisma.product.findUnique({ where: { id: data.productId }, select: { id: true } });
    if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });

    const review = await prisma.review.create({
      data: { ...data, isVerified: true },
      include: { product: { select: { id: true, name: true, slug: true } } },
    });
    return NextResponse.json({ review }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0]?.message ?? "Invalid review." }, { status: 400 });
    }
    console.error("[admin/reviews/POST]", error);
    return NextResponse.json({ error: "Failed to create review" }, { status: 500 });
  }
}

/** PATCH /api/admin/reviews  body: { id, isApproved } */
export async function PATCH(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id, isApproved } = await req.json();
    if (!id || typeof isApproved !== "boolean") {
      return NextResponse.json({ error: "id and isApproved (boolean) are required" }, { status: 400 });
    }

    const review = await prisma.review.update({
      where: { id },
      data:  { isApproved },
    });

    return NextResponse.json({ review });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") {
      return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }
    console.error("[admin/reviews/PATCH]", error);
    return NextResponse.json({ error: "Failed to update review" }, { status: 500 });
  }
}

/** DELETE /api/admin/reviews  body: { id } */
export async function DELETE(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await req.json();
    if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

    await prisma.review.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") {
      return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }
    console.error("[admin/reviews/DELETE]", error);
    return NextResponse.json({ error: "Failed to delete review" }, { status: 500 });
  }
}
