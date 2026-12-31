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
  isActive?: boolean;
  image?: string | null;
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
  highlighted: boolean;
  image?: string | null;
  edit?: {
    picks: { name: string; slug: string; image: string }[];
    colours: string[];
    occasions: string[];
    styles: { name: string; href: string }[];
  };
  children: StorefrontNavigationItem[];
}

export const STOREFRONT_NAVIGATION_SETTING_KEY = "storefront_navigation_v1";
export const MAX_STOREFRONT_NAVIGATION_ITEMS = 24;
export const MAX_STOREFRONT_NAVIGATION_CHILDREN = 40;

export type StorefrontInternalDestination = "shop" | "new-in" | "sale";

export type StorefrontNavigationDestination =
  | { type: "category"; categoryId: string }
  | { type: "internal"; key: StorefrontInternalDestination };

export interface StorefrontNavigationConfigItem {
  id: string;
  label: string;
  destination: StorefrontNavigationDestination;
  visible: boolean;
  highlighted: boolean;
  dropdownEnabled: boolean;
  childCategoryIds: string[];
}

export interface StorefrontNavigationConfig {
  version: 1;
  items: StorefrontNavigationConfigItem[];
}

export interface StorefrontNavigationIssue {
  code:
    | "duplicate-item-id"
    | "duplicate-child"
    | "missing-category"
    | "inactive-category"
    | "invalid-child"
    | "internal-dropdown";
  itemId: string;
  categoryId?: string;
  message: string;
}

const INTERNAL_DESTINATIONS: Record<StorefrontInternalDestination, { name: string; slug: string; href: string }> = {
  shop: { name: "Shop", slug: "shop", href: "/shop" },
  "new-in": { name: "New In", slug: "new-in", href: "/shop?sort=newest" },
  sale: { name: "Sale", slug: "sale", href: "/category/sale" },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseNavigationDestination(value: unknown): StorefrontNavigationDestination | null {
  if (!isRecord(value)) return null;
  if (value.type === "category" && typeof value.categoryId === "string" && value.categoryId.length <= 100) {
    return { type: "category", categoryId: value.categoryId };
  }
  if (
    value.type === "internal" &&
    typeof value.key === "string" &&
    Object.prototype.hasOwnProperty.call(INTERNAL_DESTINATIONS, value.key)
  ) {
    return { type: "internal", key: value.key as StorefrontInternalDestination };
  }
  return null;
}

export function parseStorefrontNavigationConfig(value: unknown): StorefrontNavigationConfig | null {
  let candidate = value;
  if (typeof value === "string") {
    try {
      candidate = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!isRecord(candidate) || candidate.version !== 1 || !Array.isArray(candidate.items)) return null;
  if (candidate.items.length > MAX_STOREFRONT_NAVIGATION_ITEMS) return null;

  const items: StorefrontNavigationConfigItem[] = [];
  for (const rawItem of candidate.items) {
    if (!isRecord(rawItem)) return null;
    const destination = parseNavigationDestination(rawItem.destination);
    const id = typeof rawItem.id === "string" ? rawItem.id.trim() : "";
    const label = typeof rawItem.label === "string" ? rawItem.label.trim() : "";
    if (!id || id.length > 100 || !label || label.length > 40 || !destination) return null;
    if (
      typeof rawItem.visible !== "boolean" ||
      typeof rawItem.highlighted !== "boolean" ||
      typeof rawItem.dropdownEnabled !== "boolean" ||
      !Array.isArray(rawItem.childCategoryIds) ||
      rawItem.childCategoryIds.length > MAX_STOREFRONT_NAVIGATION_CHILDREN ||
      rawItem.childCategoryIds.some((idValue) => typeof idValue !== "string" || !idValue || idValue.length > 100)
    ) {
      return null;
    }
    items.push({
      id,
      label,
      destination,
      visible: rawItem.visible,
      highlighted: rawItem.highlighted,
      dropdownEnabled: rawItem.dropdownEnabled,
      childCategoryIds: [...rawItem.childCategoryIds] as string[],
    });
  }
  return { version: 1, items };
}

export function storefrontNavigationIssues(
  config: StorefrontNavigationConfig,
  records: StorefrontCategoryRecord[],
): StorefrontNavigationIssue[] {
  const issues: StorefrontNavigationIssue[] = [];
  const categoriesById = new Map(records.map((category) => [category.id, category]));
  const seenItemIds = new Set<string>();

  for (const item of config.items) {
    if (seenItemIds.has(item.id)) {
      issues.push({ code: "duplicate-item-id", itemId: item.id, message: "Menu item IDs must be unique." });
    }
    seenItemIds.add(item.id);

    const seenChildren = new Set<string>();
    for (const childId of item.childCategoryIds) {
      if (seenChildren.has(childId)) {
        issues.push({
          code: "duplicate-child",
          itemId: item.id,
          categoryId: childId,
          message: "A dropdown category can appear only once in a menu item.",
        });
      }
      seenChildren.add(childId);
    }

    if (item.destination.type === "internal") {
      if (item.dropdownEnabled || item.childCategoryIds.length > 0) {
        issues.push({
          code: "internal-dropdown",
          itemId: item.id,
          message: "Built-in shop destinations cannot contain category dropdown items.",
        });
      }
      continue;
    }

    const parent = categoriesById.get(item.destination.categoryId);
    if (!parent) {
      issues.push({
        code: "missing-category",
        itemId: item.id,
        categoryId: item.destination.categoryId,
        message: "The linked category no longer exists. Choose another destination or hide this item.",
      });
      continue;
    }
    if (parent.isActive === false) {
      issues.push({
        code: "inactive-category",
        itemId: item.id,
        categoryId: parent.id,
        message: `The linked category “${parent.name}” is inactive and will not appear in the storefront menu.`,
      });
    }

    for (const childId of seenChildren) {
      const child = categoriesById.get(childId);
      if (!child || child.parentId !== parent.id) {
        issues.push({
          code: "invalid-child",
          itemId: item.id,
          categoryId: childId,
          message: child
            ? `“${child.name}” is no longer a direct child of “${parent.name}”.`
            : "A selected dropdown category no longer exists.",
        });
      } else if (child.isActive === false) {
        issues.push({
          code: "inactive-category",
          itemId: item.id,
          categoryId: child.id,
          message: `The dropdown category “${child.name}” is inactive and will be omitted.`,
        });
      }
    }
  }

  return issues;
}

export function resolveConfiguredStorefrontNavigation(
  config: StorefrontNavigationConfig,
  records: StorefrontCategoryRecord[],
): { navigation: StorefrontNavigationItem[]; issues: StorefrontNavigationIssue[] } {
  const categoriesById = new Map(records.map((category) => [category.id, category]));
  const issues = storefrontNavigationIssues(config, records);
  const navigation: StorefrontNavigationItem[] = [];

  for (const item of config.items) {
    if (!item.visible) continue;

    if (item.destination.type === "internal") {
      const target = INTERNAL_DESTINATIONS[item.destination.key];
      navigation.push({
        id: item.id,
        key: item.id,
        name: item.label,
        slug: target.slug,
        href: target.href,
        ...(item.destination.key === "sale" ? { special: "sale" as const } : {}),
        highlighted: item.highlighted,
        image: null,
        children: [],
      });
      continue;
    }

    const category = categoriesById.get(item.destination.categoryId);
    if (!category || category.isActive === false) continue;
    const children: StorefrontNavigationItem[] = [];
    if (item.dropdownEnabled) {
      const seenChildIds = new Set<string>();
      for (const childId of item.childCategoryIds) {
        if (seenChildIds.has(childId)) continue;
        seenChildIds.add(childId);
        const child = categoriesById.get(childId);
        if (!child || child.isActive === false || child.parentId !== category.id) continue;
        children.push({
          id: `${item.id}:${child.id}`,
          key: `${item.id}:${child.id}`,
          name: child.name,
          slug: child.slug,
          href: `/category/${child.slug}`,
          highlighted: false,
          image: child.image ?? null,
          children: [],
        });
      }
    }
    navigation.push({
      id: item.id,
      key: item.id,
      name: item.label,
      slug: category.slug,
      href: `/category/${category.slug}`,
      highlighted: item.highlighted,
      image: category.image ?? null,
      children,
    });
  }

  return { navigation, issues };
}

export function buildDefaultStorefrontNavigationConfig(
  records: StorefrontCategoryRecord[],
): StorefrontNavigationConfig {
  const plannedByKey = new Map(
    planStorefrontNavigationCategories(records).map((node) => [node.key, node]),
  );
  const saleCategory = records.find((record) => record.slug === "sale");

  return {
    version: 1,
    items: STOREFRONT_NAVIGATION.map((definition) => {
      const parent = plannedByKey.get(definition.key);
      const destination: StorefrontNavigationDestination = definition.special === "sale" && !saleCategory
        ? { type: "internal", key: "sale" }
        : { type: "category", categoryId: definition.special === "sale" ? (saleCategory?.id ?? "") : (parent?.existingId ?? "") };
      const childCategoryIds = (definition.children ?? []).flatMap((child) => {
        const id = plannedByKey.get(child.key)?.existingId;
        return id ? [id] : [];
      });
      return {
        id: `navigation-${definition.key}`,
        label: definition.name,
        destination,
        visible: true,
        highlighted: definition.special === "sale",
        dropdownEnabled: childCategoryIds.length > 0,
        childCategoryIds,
      };
    }),
  };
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
  const recordBySlug = new Map(records.map((record) => [record.slug, record]));

  return STOREFRONT_NAVIGATION.map((definition) => {
    if (definition.special === "sale") {
      return {
        id: "storefront-navigation:sale",
        key: definition.key,
        name: definition.name,
        slug: definition.slug,
        href: "/category/sale",
        special: "sale" as const,
        highlighted: true,
        image: recordBySlug.get(definition.slug)?.image ?? null,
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
      highlighted: false,
      image: recordBySlug.get(parent.slug)?.image ?? null,
      children: (definition.children ?? []).map((childDefinition) => {
        const child = plannedByKey.get(childDefinition.key)!;
        return {
          id: child.existingId ?? `storefront-navigation:${childDefinition.key}`,
          key: childDefinition.key,
          name: childDefinition.name,
          slug: child.slug,
          href: `/category/${parent.slug}?sub=${encodeURIComponent(childDefinition.slug)}`,
          highlighted: false,
          image: recordBySlug.get(child.slug)?.image ?? null,
          children: [],
        };
      }),
    };
  });
}
