import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  buildDefaultStorefrontNavigationConfig,
  buildStorefrontNavigation,
  parseStorefrontNavigationConfig,
  resolveConfiguredStorefrontNavigation,
  storefrontNavigationIssues,
  STOREFRONT_NAVIGATION_SETTING_KEY,
} from "@/lib/storefrontNavigation";

const categorySelect = {
  id: true,
  name: true,
  slug: true,
  parentId: true,
  isActive: true,
  sortOrder: true,
} as const;

async function loadNavigationData() {
  const [categories, setting] = await Promise.all([
    prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: categorySelect,
    }),
    prisma.siteSetting.findUnique({ where: { key: STOREFRONT_NAVIGATION_SETTING_KEY } }),
  ]);
  return { categories, setting };
}

export async function GET() {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { categories, setting } = await loadNavigationData();
  const storedConfig = parseStorefrontNavigationConfig(setting?.value);
  const config = storedConfig ?? buildDefaultStorefrontNavigationConfig(categories);
  const issues = storefrontNavigationIssues(config, categories);
  const preview = storedConfig
    ? resolveConfiguredStorefrontNavigation(storedConfig, categories).navigation
    : buildStorefrontNavigation(categories);

  return NextResponse.json({
    configured: Boolean(storedConfig),
    configurationError: setting && !storedConfig
      ? "The saved navigation document is invalid, so the canonical default is active. Save a corrected menu to replace it."
      : null,
    config,
    categories,
    issues,
    preview,
  });
}

export async function PUT(request: NextRequest) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const config = parseStorefrontNavigationConfig(body);
  if (!config) {
    return NextResponse.json({ error: "Invalid storefront navigation payload." }, { status: 400 });
  }

  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: categorySelect,
  });
  const issues = storefrontNavigationIssues(config, categories);
  if (issues.length > 0) {
    return NextResponse.json({
      error: "Resolve the flagged category references before saving.",
      issues,
    }, { status: 400 });
  }

  await prisma.siteSetting.upsert({
    where: { key: STOREFRONT_NAVIGATION_SETTING_KEY },
    update: { value: JSON.stringify(config) },
    create: { key: STOREFRONT_NAVIGATION_SETTING_KEY, value: JSON.stringify(config) },
  });
  revalidatePath("/", "layout");

  return NextResponse.json({
    ok: true,
    config,
    issues: [],
    preview: resolveConfiguredStorefrontNavigation(config, categories).navigation,
  });
}

export async function DELETE() {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await prisma.siteSetting.deleteMany({ where: { key: STOREFRONT_NAVIGATION_SETTING_KEY } });
  revalidatePath("/", "layout");
  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: categorySelect,
  });
  return NextResponse.json({
    ok: true,
    configured: false,
    config: buildDefaultStorefrontNavigationConfig(categories),
    preview: buildStorefrontNavigation(categories),
  });
}
