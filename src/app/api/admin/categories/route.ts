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

const categorySchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().optional(),
  parentId: z.string().nullable().optional(),
  sortOrder: z.number().int().min(0).optional(),
  image: z.string().optional(),
  showOnHomepage: z.boolean().optional(),
  homepageOrder: z.number().int().min(0).optional(),
  homepageLabel: z.string().optional(),
  homepageSubtitle: z.string().optional(),
});

export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      _count: { select: { products: true } },
      children: {
        orderBy: { sortOrder: "asc" },
        include: { _count: { select: { products: true } } },
      },
    },
    where: { parentId: null },
  });

  return NextResponse.json({ categories });
}

export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = categorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { name, description, parentId, sortOrder, image, showOnHomepage, homepageOrder, homepageLabel, homepageSubtitle } = parsed.data;
  const slug = slugify(name);

  const exists = await prisma.category.findUnique({ where: { slug } });
  if (exists) {
    return NextResponse.json({ error: "A category with this name already exists" }, { status: 409 });
  }

  const category = await prisma.category.create({
    data: {
      name,
      slug,
      description,
      parentId: parentId ?? null,
      sortOrder: sortOrder ?? 0,
      image,
      ...(showOnHomepage !== undefined && { showOnHomepage }),
      ...(homepageOrder !== undefined && { homepageOrder }),
      ...(homepageLabel !== undefined && { homepageLabel }),
      ...(homepageSubtitle !== undefined && { homepageSubtitle }),
    },
    include: { _count: { select: { products: true } } },
  });

  return NextResponse.json({ category }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const { id, ...rest } = body ?? {};
  if (!id) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }

  const patchSchema = categorySchema.partial().extend({
    isActive: z.boolean().optional(),
    showOnHomepage: z.boolean().optional(),
    homepageOrder: z.number().int().min(0).optional(),
    homepageLabel: z.string().optional(),
    homepageSubtitle: z.string().optional(),
  });
  const parsed = patchSchema.safeParse(rest);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const data: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.name) {
    data.slug = slugify(parsed.data.name);
  }

  const category = await prisma.category.update({
    where: { id },
    data,
    include: { _count: { select: { products: true } } },
  });

  return NextResponse.json({ category });
}

export async function DELETE(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }

  const cat = await prisma.category.findUnique({
    where: { id },
    include: { _count: { select: { products: true } } },
  });

  if (!cat) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (cat._count.products > 0) {
    // Soft-delete: deactivate instead of hard-delete to preserve product integrity
    await prisma.category.update({ where: { id }, data: { isActive: false } });
    return NextResponse.json({ deleted: false, deactivated: true });
  }

  await prisma.category.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
