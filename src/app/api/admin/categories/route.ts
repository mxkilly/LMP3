import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { buildCategoryTree, categorySlugify, nextAvailableCategorySlug, wouldCreateCategoryCycle } from "@/lib/categoryTree";
import {
  buildDefaultStorefrontNavigationConfig,
  parseStorefrontNavigationConfig,
  storefrontNavigationIssues,
  STOREFRONT_NAVIGATION_SETTING_KEY,
} from "@/lib/storefrontNavigation";
import { z } from "zod";

async function requireAdmin() {
  const ok = await getAdminSession();
  if (!ok) return false;
  return true;
}

const categorySchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().optional(),
  parentId: z.string().cuid().nullable().optional(),
  sortOrder: z.number().int().min(0).optional(),
  image: z.string().url().max(1000).nullable().optional(),
  showOnHomepage: z.boolean().optional(),
  homepageOrder: z.number().int().min(0).optional(),
  homepageLabel: z.string().optional(),
  homepageSubtitle: z.string().optional(),
});

export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [categories, navigationSetting] = await Promise.all([
    prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { products: true } } },
    }),
    prisma.siteSetting.findUnique({ where: { key: STOREFRONT_NAVIGATION_SETTING_KEY } }),
  ]);
  const storedNavigation = parseStorefrontNavigationConfig(navigationSetting?.value);
  const navigationConfig = storedNavigation ?? buildDefaultStorefrontNavigationConfig(categories);

  return NextResponse.json({
    categories: buildCategoryTree(categories),
    navigation: {
      configured: Boolean(storedNavigation),
      configurationError: navigationSetting && !storedNavigation
        ? "The saved navigation document is invalid, so the canonical default is active. Save a corrected menu to replace it."
        : null,
      config: navigationConfig,
      categories: categories.map(({ id, name, slug, parentId, isActive, sortOrder }) => ({
        id,
        name,
        slug,
        parentId,
        isActive,
        sortOrder,
      })),
      issues: storefrontNavigationIssues(navigationConfig, categories),
    },
  });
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
  const existingCategories = await prisma.category.findMany({
    select: { id: true, name: true, slug: true, parentId: true, isActive: true, sortOrder: true },
  });
  const normalizedName = categorySlugify(name);
  if (existingCategories.some((category) => category.parentId === (parentId ?? null) && categorySlugify(category.name) === normalizedName)) {
    return NextResponse.json({ error: "A category with this name already exists under the selected parent." }, { status: 409 });
  }
  const parent = parentId ? existingCategories.find((category) => category.id === parentId) : null;
  if (parentId && !parent) return NextResponse.json({ error: "Parent category not found." }, { status: 400 });
  const slug = nextAvailableCategorySlug(name, parent?.slug ?? null, existingCategories.map((category) => category.slug));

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

  const existingCategories = await prisma.category.findMany({
    select: { id: true, name: true, slug: true, parentId: true, isActive: true, sortOrder: true },
  });
  const current = existingCategories.find((category) => category.id === id);
  if (!current) return NextResponse.json({ error: "Category not found." }, { status: 404 });

  const parentId = parsed.data.parentId === undefined ? current.parentId : parsed.data.parentId;
  if (parentId && !existingCategories.some((category) => category.id === parentId)) {
    return NextResponse.json({ error: "Parent category not found." }, { status: 400 });
  }
  if (wouldCreateCategoryCycle(existingCategories, id, parentId)) {
    return NextResponse.json({ error: "A category cannot be its own parent or a child of one of its descendants." }, { status: 400 });
  }
  const name = parsed.data.name ?? current.name;
  const normalizedName = categorySlugify(name);
  if (existingCategories.some((category) => category.id !== id && category.parentId === parentId && categorySlugify(category.name) === normalizedName)) {
    return NextResponse.json({ error: "A category with this name already exists under the selected parent." }, { status: 409 });
  }

  // Preserve established canonical URLs when a category is edited or moved.
  const data: Record<string, unknown> = { ...parsed.data, parentId };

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
    include: { _count: { select: { products: true } }, children: { select: { id: true } } },
  });

  if (!cat) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (cat.children.length > 0) {
    return NextResponse.json({ error: "Move or delete this category's children before deleting it." }, { status: 409 });
  }

  if (cat._count.products > 0) {
    // Soft-delete: deactivate instead of hard-delete to preserve product integrity
    await prisma.category.update({ where: { id }, data: { isActive: false } });
    return NextResponse.json({ deleted: false, deactivated: true });
  }

  await prisma.category.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
