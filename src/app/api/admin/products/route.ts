import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { slugify } from "@/lib/utils";
import { z } from "zod";

async function requireAdmin() {
  const ok = await getAdminSession();
  if (!ok) return false;
  return true;
}

const productSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  price: z.number().positive(),
  comparePrice: z.number().optional().nullable(),
  categoryId: z.string(),
  images: z
    .array(z.object({ url: z.string(), alt: z.string().optional() }))
    .optional(),
  variants: z
    .array(
      z.object({
        size: z.string().optional(),
        color: z.string().optional(),
        colorHex: z.string().optional(),
        stock: z.number().int().min(0),
        sku: z.string().optional(),
        price: z.number().optional(),
      })
    )
    .optional(),
  isFeatured: z.boolean().optional(),
  isNew: z.boolean().optional(),
  isTrending: z.boolean().optional(),
  isActive: z.boolean().optional(),
  tags: z.string().optional(),
  fabric: z.string().optional(),
  careGuide: z.string().optional(),
});

export async function GET(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get("page") || "1", 10);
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
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const data = productSchema.parse(body);

    let slug = slugify(data.name);
    const existing = await prisma.product.findUnique({ where: { slug } });
    if (existing) slug = `${slug}-${Date.now()}`;

    const product = await prisma.product.create({
      data: {
        name: data.name,
        slug,
        description: data.description,
        price: data.price,
        comparePrice: data.comparePrice,
        categoryId: data.categoryId,
        isFeatured: data.isFeatured ?? false,
        isNew: data.isNew ?? true,
        isTrending: data.isTrending ?? false,
        isActive: data.isActive ?? true,
        tags: data.tags ?? "",
        fabric: data.fabric,
        careGuide: data.careGuide,
        images: {
          create: (data.images ?? []).map((img, i) => ({
            url: img.url,
            alt: img.alt ?? data.name,
            position: i,
          })),
        },
        variants: {
          create: (data.variants ?? []).map((v) => ({
            size: v.size,
            color: v.color,
            colorHex: v.colorHex,
            stock: v.stock,
            sku: v.sku,
            price: v.price,
          })),
        },
      },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}
