import { prisma } from "@/lib/prisma";
import { COLLECTIONS, collectionMatch, departmentShortcuts, filterStyles, styleProfile } from "@/lib/styleEdits";
import { coverNote } from "@/lib/lookbook";
import { unstable_cache } from "next/cache";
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
  type StorefrontNavigationItem,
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
  const navigation = config
    ? resolveConfiguredStorefrontNavigation(config, records).navigation
    : buildStorefrontNavigation(records);
  // A merchandising failure must not take down navigation or the store layout.
  return navigationEdits(navigation, records.map(({ id, parentId, slug, isActive }) =>
    ({ id, parentId, slug, isActive })), Boolean(config)).catch(() => navigation);
}

// Cache just the small public edit. Changes to the admin menu/tree change the
// cache key immediately. Stock, pricing and checkout always use the live APIs.
const navigationEdits = unstable_cache(async (
  navigation: StorefrontNavigationItem[],
  tree: Pick<CategoryRecord, "id" | "parentId" | "slug" | "isActive">[],
  configured: boolean,
) => {
  const products = await prisma.product.findMany({
    where: { isActive: true, category: { isActive: true } },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }, { id: "asc" }],
    select: {
      categoryId: true, category: { select: { slug: true } }, name: true, slug: true, tags: true,
      price: true, comparePrice: true,
      images: { orderBy: { position: "asc" }, take: 1, select: { id: true, url: true } },
      variants: { where: { isActive: true }, select: { color: true, stock: true } },
    },
  });
  if (!products.length) return navigation;
  const bySlug = new Map(tree.map(row => [row.slug, row.id]));
  function department(slug: string) {
    if (slug === "sale") return products.filter(p => Number(p.comparePrice) > Number(p.price));
    const id = bySlug.get(slug);
    if (!id) return [];
    const ids = new Set(collectCategoryAndDescendantIds(tree, id));
    const native = products.filter(p => ids.has(p.categoryId));
    return native.length || !Object.hasOwn(COLLECTIONS, slug) ? native : products.filter(p => collectionMatch(slug, p));
  }

  return navigation.map(item => {
    const rows = item.href.startsWith("/shop") ? products : department(item.slug);
    if (!rows.length) return item;
    const children = configured ? item.children : item.children.filter(child => department(child.slug).length);
    const available = rows.filter(p => p.variants.some(v => v.stock > 0));
    const { facets } = filterStyles(available.map(p => ({
      ...p, description: null, fabric: null, variants: p.variants.map(v => ({ ...v, size: null })),
    })), { size: "", color: "", occasion: "", within: "", inStock: true }, coverNote, () => []);
    // Prefer reviewed outfit leads over accessories; only select within this department.
    const rank = (p: typeof products[number]) => {
      const look = styleProfile(p, coverNote(p.images[0]?.id)).look;
      return look && /\b(dress|suits?|shirt|jeans)\b/i.test(p.name) ? 2 : look ? 1 : 0;
    };
    const picks = available.filter(p => p.images.length).sort((a, b) => rank(b) - rank(a))
      .slice(0, 2).map(p => ({ name: p.name, slug: p.slug, image: p.images[0].url }));
    return {
      ...item, children,
      edit: {
        picks, colours: facets.colors, occasions: facets.occasions.map(o => o.label),
        styles: configured ? [] : departmentShortcuts(available.map(p => p.name), children.map(c => c.name), item.href),
      },
    };
  });
}, ["storefront-navigation-edits-v1"], { revalidate: 120 });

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
