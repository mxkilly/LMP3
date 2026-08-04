import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { slugify } from "@/lib/utils";
import { z } from "zod";

async function requireAdmin() {
  const ok = await getAdminSession();
  return !!ok;
}

const patchSchema = z.object({
  name:         z.string().min(2).max(255).optional(),
  description:  z.string().max(5000).optional().nullable(),
  price:        z.number().positive().optional(),
  comparePrice: z.number().positive().optional().nullable(),
  categoryId:   z.string().optional(),
  isActive:     z.boolean().optional(),
  isFeatured:   z.boolean().optional(),
  isNew:        z.boolean().optional(),
  isTrending:   z.boolean().optional(),
  tags:         z.string().max(500).optional(),
  fabric:       z.string().max(200).optional().nullable(),
  careGuide:    z.string().max(500).optional().nullable(),
  images: z
    .array(z.object({ url: z.string().url().max(1000), alt: z.string().max(255).optional() }))
    .max(10)
    .optional(),
  variants: z
    .array(
      z.object({
        id:       z.string().optional(),
        size:     z.string().max(20).optional().nullable(),
        color:    z.string().max(50).optional().nullable(),
        colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().nullable(),
        stock:    z.number().int().min(0).max(99999),
        sku:      z.string().max(100).optional().nullable(),
        price:    z.number().positive().optional().nullable(),
      })
    )
    .optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      images:   { orderBy: { position: "asc" } },
      variants: true,
      category: { select: { id: true, name: true } },
    },
  });
  if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });
  return NextResponse.json({ product });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await req.json();
    const data = patchSchema.parse(body);

    // Verify product exists before starting the transaction
    const existing = await prisma.product.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    // ── Atomic: scalar update + image replace + variant sync ──────────────────
    const updated = await prisma.$transaction(async (tx) => {
      // Build scalar update payload
      const updateData: Record<string, unknown> = {};

      if (data.name !== undefined) {
        updateData.name = data.name;
        const newSlug = slugify(data.name);
        const conflict = await tx.product.findFirst({
          where: { slug: newSlug, NOT: { id } },
          select: { id: true },
        });
        updateData.slug = conflict ? `${newSlug}-${Date.now()}` : newSlug;
      }
      if (data.description  !== undefined) updateData.description  = data.description;
      if (data.price        !== undefined) updateData.price        = data.price;
      if (data.comparePrice !== undefined) updateData.comparePrice = data.comparePrice;
      if (data.categoryId   !== undefined) updateData.categoryId   = data.categoryId;
      if (data.isActive     !== undefined) updateData.isActive     = data.isActive;
      if (data.isFeatured   !== undefined) updateData.isFeatured   = data.isFeatured;
      if (data.isNew        !== undefined) updateData.isNew        = data.isNew;
      if (data.isTrending   !== undefined) updateData.isTrending   = data.isTrending;
      if (data.tags         !== undefined) updateData.tags         = data.tags;
      if (data.fabric       !== undefined) updateData.fabric       = data.fabric;
      if (data.careGuide    !== undefined) updateData.careGuide    = data.careGuide;

      if (Object.keys(updateData).length > 0) {
        await tx.product.update({ where: { id }, data: updateData });
      }

      // Replace images if provided
      if (data.images !== undefined) {
        await tx.productImage.deleteMany({ where: { productId: id } });
        if (data.images.length > 0) {
          await tx.productImage.createMany({
            data: data.images.map((img, i) => ({
              productId: id,
              url:       img.url,
              alt:       img.alt ?? "",
              position:  i,
            })),
          });
        }
      }

      // Sync variants: delete removed, update existing, create new
      if (data.variants !== undefined) {
        const incomingIds = data.variants.filter((v) => v.id).map((v) => v.id!);

        await tx.productVariant.deleteMany({
          where: { productId: id, id: { notIn: incomingIds } },
        });

        for (const v of data.variants) {
          if (v.id) {
            await tx.productVariant.update({
              where: { id: v.id },
              data: {
                size:     v.size,
                color:    v.color,
                colorHex: v.colorHex,
                stock:    v.stock,
                sku:      v.sku,
                price:    v.price,
              },
            });
          } else {
            await tx.productVariant.create({
              data: {
                productId: id,
                size:      v.size,
                color:     v.color,
                colorHex:  v.colorHex,
                stock:     v.stock,
                sku:       v.sku,
                price:     v.price,
              },
            });
          }
        }
      }

      return tx.product.findUnique({
        where: { id },
        include: {
          images:   { orderBy: { position: "asc" } },
          variants: true,
          category: { select: { id: true, name: true } },
        },
      });
    });

    return NextResponse.json({ product: updated });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0]?.message ?? "Invalid data" }, { status: 400 });
    }
    console.error("[admin/products/PATCH]", error);
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const existing = await prisma.product.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    // Soft-delete if the product has order history — preserves historical records
    const orderCount = await prisma.orderItem.count({ where: { productId: id } });
    if (orderCount > 0) {
      await prisma.product.update({ where: { id }, data: { isActive: false } });
      return NextResponse.json({ success: true, softDeleted: true });
    }

    // Hard-delete: cascade removes images + variants; clean up wishlists first
    await prisma.$transaction([
      prisma.wishlist.deleteMany({ where: { productId: id } }),
      prisma.product.delete({ where: { id } }),
    ]);

    return NextResponse.json({ success: true, softDeleted: false });
  } catch (error) {
    console.error("[admin/products/DELETE]", error);
    return NextResponse.json({ error: "Failed to delete product" }, { status: 500 });
  }
}
