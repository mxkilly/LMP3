import { prisma } from "@/lib/prisma";
import { COLLECTIONS, collectionMatch } from "@/lib/styleEdits";
import { cache } from "react";
import {
  buildCategoryTree,
  collectCategoryAndDescendantIds,
  resolveCategoryScope,
  type CategoryTreeNode,
  type CategoryTreeRecord,
} from "@/lib/categoryTree";
import {
  MAX_HOMEPAGE_CATEGORY_IMAGES,
  mergeHomepageCategoryImages,
} from "@/lib/productImages";
import {
  buildStorefrontNavigation,
  parseStorefrontNavigationConfig,
  resolveConfiguredStorefrontNavigation,
  STOREFRONT_NAVIGATION_SETTING_KEY,
} from "@/lib/storefrontNavigation";

export interface CategoryRecord extends CategoryTreeRecord {
  description: string | null;
  image: string | null;
  showOnHomepage: boolean;
  homepageOrder: number;
  homepageLabel: string | null;
  homepageSubtitle: string | null;
}

const categorySelect = {
  id: true,
  name: true,
  slug: true,
  parentId: true,
  isActive: true,
  sortOrder: true,
  description: true,
  image: true,
  showOnHomepage: true,
  homepageOrder: true,
  homepageLabel: true,
  homepageSubtitle: true,
} as const;

export async function getCategoryRecords(): Promise<CategoryRecord[]> {
  return prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: categorySelect,
  });
}

function pruneInactive<T extends CategoryTreeRecord>(nodes: CategoryTreeNode<T>[]): CategoryTreeNode<T>[] {
  return nodes.flatMap((node) => node.isActive
    ? [{ ...node, children: pruneInactive(node.children) }]
    : []);
}

export async function getActiveCategoryTree(): Promise<CategoryTreeNode<CategoryRecord>[]> {
  return pruneInactive(buildCategoryTree(await getCategoryRecords()));
}

export async function getStorefrontNavigation() {
  const [records, setting] = await Promise.all([
    getCategoryRecords(),
    prisma.siteSetting.findUnique({ where: { key: STOREFRONT_NAVIGATION_SETTING_KEY } }),
  ]);
  const config = parseStorefrontNavigationConfig(setting?.value);
  return config
    ? resolveConfiguredStorefrontNavigation(config, records).navigation
    : buildStorefrontNavigation(records);
}

export async function resolveActiveCategoryScope(requestedSlug: string, subcategorySlug?: string | null) {
  const scope = resolveCategoryScope(await getCategoryRecords(), requestedSlug, subcategorySlug);
  if (!scope) return null;
  const fallbackIds = await getFallbackIds(scope.selected.slug, scope.categoryIds);
  return { ...scope, fallbackIds };
}

// Some featured departments are empty because the products are filed under a
// broader parent. Derive both the tile and the destination from the same set.
async function getFallbackIds(slug: string, categoryIds: string[]) {
  if (!Object.hasOwn(COLLECTIONS, slug)) return null;
  const native = await prisma.product.findFirst({ where: { isActive: true, categoryId: { in: categoryIds } }, select: { id: true } });
  if (native) return null;
  const items = await fallbackCatalog();
  return items.filter(item => collectionMatch(slug, item)).map(item => item.id);
}

const fallbackCatalog = cache(() => prisma.product.findMany({
    where: { isActive: true, category: { isActive: true } },
    select: { id: true, name: true, tags: true, category: { select: { slug: true } } },
}));

export async function getHomepageCategories() {
  const allCategories = await getCategoryRecords();
  const homepageCategories = allCategories
    .filter((category) => category.isActive && category.showOnHomepage)
    .sort((a, b) => a.homepageOrder - b.homepageOrder || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));

  return Promise.all(homepageCategories.map(async (category) => {
    const categoryIds = collectCategoryAndDescendantIds(allCategories, category.id);
    const fallbackIds = await getFallbackIds(category.slug, categoryIds);
    const products = await prisma.product.findMany({
      where: { isActive: true, ...(fallbackIds ? { id: { in: fallbackIds } } : { categoryId: { in: categoryIds } }), images: { some: {} } },
      orderBy: [{ isFeatured: "desc" }, { updatedAt: "desc" }],
      take: MAX_HOMEPAGE_CATEGORY_IMAGES * 2,
      select: { images: { orderBy: { position: "asc" }, take: 1, select: { url: true } } },
    });
    return {
      id: category.id,
      name: category.name,
      slug: category.slug,
      image: category.image,
      images: mergeHomepageCategoryImages(category.image, products.map((product) => product.images[0]?.url)),
      homepageLabel: category.homepageLabel,
      homepageSubtitle: category.homepageSubtitle,
      homepageOrder: category.homepageOrder,
    };
  }));
}
