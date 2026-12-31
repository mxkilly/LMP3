import { after, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { slugify } from "@/lib/utils";
import { normalizeVariantOptionKey, roundMoney } from "@/lib/commerceRules";
import { sendVariantBackInStockNotifications } from "@/lib/stockNotifications";
import { MAX_PRODUCT_IMAGES, productImagesSchema } from "@/lib/productImages";
import { MAX_PRODUCT_SIZE_MEASUREMENTS, sizeMeasurementsSchema } from "@/lib/productSizeMeasurements";
import { invalidSizeMeasurementLabels } from "@/lib/sizeFinder";
import { parseBoundedJsonRequest } from "@/lib/boundedJson";
import { z } from "zod";

const MAX_ADMIN_PRODUCT_BODY_BYTES = 1024 * 1024;
const MAX_PRODUCT_VARIANTS = 200;

const variantSchema = z.object({
  id: z.string().cuid().optional(),
  size: z.string().trim().max(40).optional().nullable(),
  color: z.string().trim().max(80).optional().nullable(),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().nullable(),
  swatchImageUrl: z.string().url().max(1000).optional().nullable(),
  stock: z.number().int().min(0).max(999_999),
  sku: z.string().trim().max(100).optional().nullable(),
  price: z.number().positive().max(1_000_000).optional().nullable(),
});

const patchSchema = z
  .object({
    name: z.string().trim().min(2).max(255).optional(),
    description: z.string().trim().max(5000).optional().nullable(),
    price: z.number().positive().max(1_000_000).optional(),
    comparePrice: z.number().positive().max(1_000_000).optional().nullable(),
    categoryId: z.string().cuid().optional(),
    isActive: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
    isNew: z.boolean().optional(),
    isTrending: z.boolean().optional(),
    tags: z.string().max(500).optional(),
    fabric: z.string().max(200).optional().nullable(),
    careGuide: z.string().max(500).optional().nullable(),
    images: productImagesSchema.optional(),
    variants: z.array(variantSchema).min(1).max(MAX_PRODUCT_VARIANTS).optional(),
    sizeMeasurements: sizeMeasurementsSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.variants) return;
    const optionKeys = new Set<string>();
    const skus = new Set<string>();
    data.variants.forEach((variant, index) => {
      const optionKey = normalizeVariantOptionKey(variant.size, variant.color);
      if (optionKeys.has(optionKey)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["variants", index], message: "Duplicate size and colour combination" });
      }
      optionKeys.add(optionKey);
      const sku = variant.sku?.trim().toUpperCase();
      if (sku && skus.has(sku)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["variants", index, "sku"], message: "Duplicate SKU in this product" });
      }
      if (sku) skus.add(sku);
    });
  });

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      images: { orderBy: { position: "asc" } },
      variants: { where: { isActive: true }, orderBy: { createdAt: "asc" } },
      category: { select: { id: true, name: true } },
      sizeMeasurements: { orderBy: { sizeLabel: "asc" } },
    },
  });
  if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });
  return NextResponse.json({ product });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await params;
    const parsedRequest = await parseBoundedJsonRequest(req, patchSchema, {
      maxBytes: MAX_ADMIN_PRODUCT_BODY_BYTES,
      arrayLimits: [
        { path: ["images"], maxItems: MAX_PRODUCT_IMAGES },
        { path: ["variants"], maxItems: MAX_PRODUCT_VARIANTS },
        { path: ["sizeMeasurements"], maxItems: MAX_PRODUCT_SIZE_MEASUREMENTS },
      ],
    });
    if (!parsedRequest.ok) {
      if (parsedRequest.kind === "TOO_LARGE") {
        return NextResponse.json({ error: "Product data is too large." }, { status: 413 });
      }
      const error = parsedRequest.kind === "INVALID_INPUT"
        ? parsedRequest.error.errors[0]?.message
        : undefined;
      return NextResponse.json({ error: error ?? "Invalid data" }, { status: 400 });
    }
    const data = parsedRequest.data;
    const existing = await prisma.product.findUnique({
      where: { id },
      include: { variants: true, sizeMeasurements: true },
    });
    if (!existing) return NextResponse.json({ error: "Product not found" }, { status: 404 });

    if (data.variants) {
      const existingIds = new Set(existing.variants.map((variant) => variant.id));
      const foreignId = data.variants.find((variant) => variant.id && !existingIds.has(variant.id));
      if (foreignId) return NextResponse.json({ error: "A submitted variant does not belong to this product." }, { status: 400 });
    }

    if (data.variants !== undefined || data.sizeMeasurements !== undefined) {
      const variantSizes = data.variants ?? existing.variants.filter((variant) => variant.isActive);
      const measurements = data.sizeMeasurements ?? existing.sizeMeasurements;
      const invalidMeasurementLabels = invalidSizeMeasurementLabels(measurements, variantSizes);
      if (invalidMeasurementLabels.length) {
        return NextResponse.json({ error: `Size measurements must match product variant sizes: ${invalidMeasurementLabels.join(", ")}.` }, { status: 400 });
      }
    }

    const restockedIds: string[] = [];
    const updated = await prisma.$transaction(async (tx) => {
      const scalarData: Record<string, unknown> = {};
      if (data.name !== undefined) {
        scalarData.name = data.name;
        const candidate = slugify(data.name);
        const conflict = await tx.product.findFirst({ where: { slug: candidate, NOT: { id } }, select: { id: true } });
        scalarData.slug = conflict ? `${candidate}-${Date.now()}` : candidate;
      }
      if (data.description !== undefined) scalarData.description = data.description;
      if (data.price !== undefined) scalarData.price = roundMoney(data.price);
      if (data.comparePrice !== undefined) scalarData.comparePrice = data.comparePrice == null ? null : roundMoney(data.comparePrice);
      if (data.categoryId !== undefined) scalarData.categoryId = data.categoryId;
      if (data.isActive !== undefined) scalarData.isActive = data.isActive;
      if (data.isFeatured !== undefined) scalarData.isFeatured = data.isFeatured;
      if (data.isNew !== undefined) scalarData.isNew = data.isNew;
      if (data.isTrending !== undefined) scalarData.isTrending = data.isTrending;
      if (data.tags !== undefined) scalarData.tags = data.tags;
      if (data.fabric !== undefined) scalarData.fabric = data.fabric;
      if (data.careGuide !== undefined) scalarData.careGuide = data.careGuide;
      if (Object.keys(scalarData).length) await tx.product.update({ where: { id }, data: scalarData });

      if (data.images !== undefined) {
        // Keep reviewed photo identities on edits to stock, text or order.
        // Only reuse IDs belonging to this product and this exact image URL.
        const previous = await tx.productImage.findMany({ where: { productId: id }, select: { id: true, url: true } });
        const retained = new Map(previous.map(image => [image.url, image.id]));
        await tx.productImage.deleteMany({ where: { productId: id } });
        if (data.images.length) {
          await tx.productImage.createMany({
            data: data.images.map((image, position) => {
              const imageId = retained.get(image.url);
              retained.delete(image.url);
              return {
                ...(imageId ? { id: imageId } : {}),
                productId: id,
                url: image.url,
                originalUrl: image.originalUrl || null,
                backgroundRemoved: image.backgroundRemoved ?? false,
                alt: image.alt ?? data.name ?? existing.name,
                position,
              };
            }),
          });
        }
      }

      if (data.variants !== undefined) {
        const incomingIds = new Set(data.variants.flatMap((variant) => (variant.id ? [variant.id] : [])));
        for (const oldVariant of existing.variants) {
          if (incomingIds.has(oldVariant.id)) continue;
          const hasHistory = (await tx.orderItem.count({ where: { variantId: oldVariant.id } })) > 0;
          if (hasHistory) {
            await tx.productVariant.update({
              where: { id: oldVariant.id },
              data: {
                isActive: false,
                stock: 0,
                optionKey: `${oldVariant.optionKey}#archived-${oldVariant.id}`,
                sku: null,
              },
            });
          } else {
            await tx.productVariant.delete({ where: { id: oldVariant.id } });
          }
        }

        for (const variant of data.variants) {
          const optionKey = normalizeVariantOptionKey(variant.size, variant.color);
          const sku = variant.sku?.trim().toUpperCase() || null;
          if (variant.id) {
            const previous = existing.variants.find((candidate) => candidate.id === variant.id)!;
            await tx.productVariant.update({
              where: { id: variant.id },
              data: {
                size: variant.size || null,
                color: variant.color || null,
                colorHex: variant.colorHex || null,
                swatchImageUrl: variant.swatchImageUrl || null,
                optionKey,
                isActive: true,
                stock: variant.stock,
                sku,
                price: variant.price == null ? null : roundMoney(variant.price),
              },
            });
            if (previous.stock === 0 && variant.stock > 0) restockedIds.push(variant.id);
          } else {
            const created = await tx.productVariant.create({
              data: {
                productId: id,
                size: variant.size || null,
                color: variant.color || null,
                colorHex: variant.colorHex || null,
                swatchImageUrl: variant.swatchImageUrl || null,
                optionKey,
                stock: variant.stock,
                sku,
                price: variant.price == null ? null : roundMoney(variant.price),
              },
            });
            if (created.stock > 0) restockedIds.push(created.id);
          }
        }
      }

      if (data.sizeMeasurements !== undefined) {
        await tx.productSizeMeasurement.deleteMany({ where: { productId: id } });
        if (data.sizeMeasurements.length) {
          await tx.productSizeMeasurement.createMany({
            data: data.sizeMeasurements.map((row) => ({
              productId: id,
              sizeLabel: row.sizeLabel,
              chestCm: row.chestCm,
              bustCm: row.bustCm,
              underbustCm: row.underbustCm,
              waistCm: row.waistCm,
              hipsCm: row.hipsCm,
              garmentLengthCm: row.garmentLengthCm,
              inseamCm: row.inseamCm,
            })),
          });
        }
      }

      return tx.product.findUnique({
        where: { id },
        include: {
          images: { orderBy: { position: "asc" } },
          variants: { where: { isActive: true }, orderBy: { createdAt: "asc" } },
          category: { select: { id: true, name: true } },
          sizeMeasurements: { orderBy: { sizeLabel: "asc" } },
        },
      });
    });

    if (restockedIds.length) {
      after(async () => {
        for (const variantId of restockedIds) await sendVariantBackInStockNotifications(variantId);
      });
    }

    return NextResponse.json({ product: updated });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0]?.message ?? "Invalid data" }, { status: 400 });
    }
    if ((error as { code?: string }).code === "P2002") {
      return NextResponse.json({ error: "A SKU or size/colour combination already exists." }, { status: 409 });
    }
    console.error("[admin/products/PATCH]", error);
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await params;
    const existing = await prisma.product.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return NextResponse.json({ error: "Product not found" }, { status: 404 });

    const orderCount = await prisma.orderItem.count({ where: { productId: id } });
    if (orderCount > 0) {
      await prisma.product.update({ where: { id }, data: { isActive: false } });
      return NextResponse.json({ success: true, softDeleted: true });
    }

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
