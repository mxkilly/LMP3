import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const productInclude = {
  images: { orderBy: { position: "asc" } },
  variants: { where: { isActive: true } },
  category: {
    include: {
      parent: { include: { parent: true } },
    },
  },
  reviews: {
    where: { isApproved: true },
    orderBy: { createdAt: "desc" },
  },
} as const;

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;

    // Support lookup by slug (store) or by cuid id (cart/wishlist)
    let product = await prisma.product.findUnique({
      where: { slug, isActive: true },
      include: productInclude,
    });

    if (!product) {
      product = await prisma.product.findUnique({
        where: { id: slug, isActive: true },
        include: productInclude,
      });
    }

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    // Recommendations prefer the exact category, then its parent/siblings, then active store products.
    const exactCategory = await prisma.product.findMany({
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

    const related = [...exactCategory];
    if (related.length < 6 && product.category.parentId) {
      const family = await prisma.category.findMany({
        where: {
          isActive: true,
          OR: [
            { id: product.category.parentId },
            { parentId: product.category.parentId },
          ],
        },
        select: { id: true },
      });
      const familyProducts = await prisma.product.findMany({
        where: {
          categoryId: { in: family.map((category) => category.id) },
          isActive: true,
          id: { notIn: [product.id, ...related.map((item) => item.id)] },
        },
        take: 6 - related.length,
        include: {
          images: { orderBy: { position: "asc" }, take: 2 },
          variants: { where: { isActive: true } },
        },
      });
      related.push(...familyProducts);
    }

    if (related.length < 6) {
      const fallback = await prisma.product.findMany({
        where: {
          isActive: true,
          id: { notIn: [product.id, ...related.map((item) => item.id)] },
        },
        orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
        take: 6 - related.length,
        include: {
          images: { orderBy: { position: "asc" }, take: 2 },
          variants: { where: { isActive: true } },
        },
      });
      related.push(...fallback);
    }

    return NextResponse.json({ product, related });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to fetch product" },
      { status: 500 }
    );
  }
}
