import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { slugify } from "@/lib/utils";
import { normalizeVariantOptionKey, roundMoney } from "@/lib/commerceRules";
import { productImagesSchema } from "@/lib/productImages";
import { z } from "zod";

const variantSchema = z.object({
  size: z.string().trim().max(40).optional().nullable(),
  color: z.string().trim().max(80).optional().nullable(),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().nullable(),
  swatchImageUrl: z.string().url().max(1000).optional().nullable(),
  stock: z.number().int().min(0).max(999_999),
  sku: z.string().trim().max(100).optional().nullable(),
  price: z.number().positive().max(1_000_000).optional().nullable(),
});

const productSchema = z
  .object({
    name: z.string().trim().min(2).max(255),
    description: z.string().trim().max(5000).optional().nullable(),
    price: z.number().positive().max(1_000_000),
    comparePrice: z.number().positive().max(1_000_000).optional().nullable(),
    categoryId: z.string().cuid(),
    images: productImagesSchema.optional(),
    variants: z.array(variantSchema).min(1, "At least one product variant is required").max(200),
    isFeatured: z.boolean().optional(),
    isNew: z.boolean().optional(),
    isTrending: z.boolean().optional(),
    isActive: z.boolean().optional(),
    tags: z.string().max(500).optional(),
    fabric: z.string().max(200).optional().nullable(),
    careGuide: z.string().max(500).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    const optionKeys = new Set<string>();
    const skus = new Set<string>();
    data.variants.forEach((variant, index) => {
      const optionKey = normalizeVariantOptionKey(variant.size, variant.color);
      if (optionKeys.has(optionKey)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["variants", index],
          message: "Duplicate size and colour combination",
        });
      }
      optionKeys.add(optionKey);
      const sku = variant.sku?.trim().toUpperCase();
      if (sku && skus.has(sku)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["variants", index, "sku"],
          message: "Duplicate SKU in this product",
        });
      }
      if (sku) skus.add(sku);
    });
  });

export async function GET(req: NextRequest) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
  const limit = searchParams.get("all") === "true" ? 200 : 20;

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        category: { select: { name: true } },
        images: { take: 1 },
        variants: true,
      },
    }),
    prisma.product.count(),
  ]);

  return NextResponse.json({ products, total });
}

export async function POST(req: NextRequest) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = productSchema.parse(await req.json());
    let slug = slugify(data.name);
    if (await prisma.product.findUnique({ where: { slug } })) slug = `${slug}-${Date.now()}`;

    const product = await prisma.product.create({
      data: {
        name: data.name,
        slug,
        description: data.description,
        price: roundMoney(data.price),
        comparePrice: data.comparePrice == null ? null : roundMoney(data.comparePrice),
        categoryId: data.categoryId,
        isFeatured: data.isFeatured ?? false,
        isNew: data.isNew ?? true,
        isTrending: data.isTrending ?? false,
        isActive: data.isActive ?? true,
        tags: data.tags ?? "",
        fabric: data.fabric,
        careGuide: data.careGuide,
        images: {
          create: (data.images ?? []).map((image, position) => ({
            url: image.url,
            originalUrl: image.originalUrl || null,
            backgroundRemoved: image.backgroundRemoved ?? false,
            alt: image.alt ?? data.name,
            position,
          })),
        },
        variants: {
          create: data.variants.map((variant) => ({
            size: variant.size || null,
            color: variant.color || null,
            colorHex: variant.colorHex || null,
            swatchImageUrl: variant.swatchImageUrl || null,
            optionKey: normalizeVariantOptionKey(variant.size, variant.color),
            stock: variant.stock,
            sku: variant.sku?.trim().toUpperCase() || null,
            price: variant.price == null ? null : roundMoney(variant.price),
          })),
        },
      },
      include: { images: true, variants: true },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0]?.message || "Invalid product" }, { status: 400 });
    }
    if ((error as { code?: string }).code === "P2002") {
      return NextResponse.json({ error: "A SKU or variant combination already exists." }, { status: 409 });
    }
    console.error("[admin/products/POST]", error);
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}
