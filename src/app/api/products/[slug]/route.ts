import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;

    const include = {
      images: { orderBy: { position: "asc" } },
      variants: { where: { isActive: true } },
      category: true,
      reviews: {
        where: { isApproved: true },
        orderBy: { createdAt: "desc" },
      },
    } as const;

    // Support lookup by slug (store) or by cuid id (cart/wishlist)
    let product = await prisma.product.findUnique({
      where: { slug, isActive: true },
      include,
    });

    if (!product) {
      product = await prisma.product.findUnique({
        where: { id: slug, isActive: true },
        include,
      });
    }

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    // Fetch related products
    const related = await prisma.product.findMany({
      where: {
        categoryId: product.categoryId,
        isActive: true,
        id: { not: product.id },
      },
      take: 6,
      include: {
        images: { orderBy: { position: "asc" }, take: 2 },
        variants: { where: { isActive: true } },
      },
    });

    return NextResponse.json({ product, related });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to fetch product" },
      { status: 500 }
    );
  }
}
