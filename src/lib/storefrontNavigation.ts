function categorySlugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/\+/g, " plus ")
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function nextAvailableCategorySlug(
  name: string,
  parentSlug: string | null,
  existingSlugs: Iterable<string>,
): string {
  const baseName = categorySlugify(name) || "category";
  const base = parentSlug ? `${parentSlug}-${baseName}` : baseName;
  const used = new Set(existingSlugs);
  if (!used.has(base)) return base;
  let suffix = 2;
  while (used.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

interface NavigationDefinition {
  key: string;
  name: string;
  slug: string;
  nameAliases?: readonly string[];
  slugAliases?: readonly string[];
  special?: "sale";
  children?: readonly NavigationDefinition[];
}

export const STOREFRONT_NAVIGATION: readonly NavigationDefinition[] = [
  {
    key: "women",
    name: "Women",
    slug: "women",
    children: [
      { key: "women.dresses", name: "Dresses", slug: "dresses" },
      { key: "women.tops", name: "Tops", slug: "tops" },
      { key: "women.jeans", name: "Jeans", slug: "jeans" },
      { key: "women.sets", name: "Sets", slug: "sets" },
      { key: "women.party-wear", name: "Party Wear", slug: "party-wear" },
    ],
  },
  {
    key: "curve-plus",
    name: "Curve+",
    slug: "curve-plus",
    children: [
      { key: "curve-plus.dresses", name: "Dresses", slug: "dresses" },
      { key: "curve-plus.tops", name: "Tops", slug: "tops" },
      { key: "curve-plus.jeans", name: "Jeans", slug: "jeans" },
      { key: "curve-plus.sets", name: "Sets", slug: "sets" },
    ],
  },
  {
    key: "men",
    name: "Men",
    slug: "men",
    children: [
      { key: "men.shirts", name: "Shirts", slug: "shirts" },
      { key: "men.trousers", name: "Trousers", slug: "trousers" },
      { key: "men.streetwear", name: "Streetwear", slug: "streetwear" },
      { key: "men.suits", name: "Suits", slug: "suits" },
    ],
  },
  {
    key: "kids",
    name: "Kids",
    slug: "kids",
    children: [
      { key: "kids.boys", name: "Boys", slug: "boys" },
      { key: "kids.girls", name: "Girls", slug: "girls" },
      { key: "kids.babies", name: "Babies", slug: "babies" },
    ],
  },
  { key: "shoes", name: "Shoes", slug: "shoes" },
  { key: "bags", name: "Bags", slug: "bags" },
  {
    key: "ankara",
    name: "Ankara",
    slug: "ankara",
    nameAliases: ["Ankara-Inspired"],
    slugAliases: ["ankara-inspired"],
  },
  { key: "sale", name: "Sale", slug: "sale", special: "sale" },
];

export interface StorefrontCategoryRecord {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
}

export interface StorefrontNavigationPlanNode {
  key: string;
  name: string;
  slug: string;
  parentKey: string | null;
  sortOrder: number;
  existingId: string | null;
}

export interface StorefrontNavigationItem {
  id: string;
  key: string;
  name: string;
  slug: string;
  href: string;
  special?: "sale";
  children: StorefrontNavigationItem[];
}

function findMatchingCategory(
  records: StorefrontCategoryRecord[],
  definition: NavigationDefinition,
  parentId: string | null,
) {
  const siblings = records.filter((record) => record.parentId === parentId);
  const acceptedSlugs = new Set([definition.slug, ...(definition.slugAliases ?? [])]);
  const slugMatch = siblings.find((record) => acceptedSlugs.has(record.slug));
  if (slugMatch) return slugMatch;

  const acceptedNames = new Set(
    [definition.name, ...(definition.nameAliases ?? [])].map(categorySlugify),
  );
  return siblings.find((record) => acceptedNames.has(categorySlugify(record.name)));
}

export function planStorefrontNavigationCategories(
  records: StorefrontCategoryRecord[],
): StorefrontNavigationPlanNode[] {
  const workingRecords = records.map((record) => ({ ...record }));
  const usedSlugs = new Set(workingRecords.map((record) => record.slug));
  const planned: StorefrontNavigationPlanNode[] = [];

  for (const [parentIndex, parentDefinition] of STOREFRONT_NAVIGATION.entries()) {
    if (parentDefinition.special) continue;

    let parent = findMatchingCategory(workingRecords, parentDefinition, null);
    const parentExistingId = parent?.id ?? null;
    if (!parent) {
      const slug = nextAvailableCategorySlug(parentDefinition.name, null, usedSlugs);
      parent = {
        id: `planned:${parentDefinition.key}`,
        name: parentDefinition.name,
        slug,
        parentId: null,
      };
      workingRecords.push(parent);
      usedSlugs.add(slug);
    }
    planned.push({
      key: parentDefinition.key,
      name: parentDefinition.name,
      slug: parent.slug,
      parentKey: null,
      sortOrder: parentIndex,
      existingId: parentExistingId,
    });

    for (const [childIndex, childDefinition] of (parentDefinition.children ?? []).entries()) {
      let child = findMatchingCategory(workingRecords, childDefinition, parent.id);
      const childExistingId = child?.id ?? null;
      if (!child) {
        const slug = nextAvailableCategorySlug(childDefinition.name, parent.slug, usedSlugs);
        child = {
          id: `planned:${childDefinition.key}`,
          name: childDefinition.name,
          slug,
          parentId: parent.id,
        };
        workingRecords.push(child);
        usedSlugs.add(slug);
      }
      planned.push({
        key: childDefinition.key,
        name: childDefinition.name,
        slug: child.slug,
        parentKey: parentDefinition.key,
        sortOrder: childIndex,
        existingId: childExistingId,
      });
    }
  }

  return planned;
}

export function buildStorefrontNavigation(
  records: StorefrontCategoryRecord[],
): StorefrontNavigationItem[] {
  const plannedByKey = new Map(
    planStorefrontNavigationCategories(records).map((node) => [node.key, node]),
  );

  return STOREFRONT_NAVIGATION.map((definition) => {
    if (definition.special === "sale") {
      return {
        id: "storefront-navigation:sale",
        key: definition.key,
        name: definition.name,
        slug: definition.slug,
        href: "/category/sale",
        special: "sale" as const,
        children: [],
      };
    }

    const parent = plannedByKey.get(definition.key)!;
    return {
      id: parent.existingId ?? `storefront-navigation:${definition.key}`,
      key: definition.key,
      name: definition.name,
      slug: parent.slug,
      href: `/category/${parent.slug}`,
      children: (definition.children ?? []).map((childDefinition) => {
        const child = plannedByKey.get(childDefinition.key)!;
        return {
          id: child.existingId ?? `storefront-navigation:${childDefinition.key}`,
          key: childDefinition.key,
          name: childDefinition.name,
          slug: child.slug,
          href: `/category/${parent.slug}?sub=${encodeURIComponent(childDefinition.slug)}`,
          children: [],
        };
      }),
    };
  });
}
