export function categorySlugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/\+/g, " plus ")
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export interface CategoryTreeRecord {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  isActive: boolean;
  sortOrder: number;
}

export type CategoryTreeNode<T extends CategoryTreeRecord> = T & {
  children: CategoryTreeNode<T>[];
};

export interface FlatCategoryNode<T extends CategoryTreeRecord> {
  category: CategoryTreeNode<T>;
  depth: number;
}

function compareCategories(a: CategoryTreeRecord, b: CategoryTreeRecord): number {
  return a.sortOrder - b.sortOrder || a.name.localeCompare(b.name);
}

export function buildCategoryTree<T extends CategoryTreeRecord>(records: T[]): CategoryTreeNode<T>[] {
  const nodes = new Map<string, CategoryTreeNode<T>>(
    records.map((record) => [record.id, { ...record, children: [] }]),
  );
  const parentById = new Map(records.map((record) => [record.id, record.parentId]));
  const ancestryState = new Map<string, "safe" | "unsafe">();
  const unsafeAncestry = new Set<string>();

  for (const record of records) {
    if (ancestryState.has(record.id)) continue;
    const path: string[] = [];
    const pathIndex = new Map<string, number>();
    let cursor: string | null | undefined = record.id;
    let entersCycle = false;

    while (cursor && parentById.has(cursor)) {
      const settled = ancestryState.get(cursor);
      if (settled) {
        entersCycle = settled === "unsafe";
        break;
      }
      if (pathIndex.has(cursor)) {
        entersCycle = true;
        break;
      }
      pathIndex.set(cursor, path.length);
      path.push(cursor);
      cursor = parentById.get(cursor);
    }

    for (const id of path) {
      ancestryState.set(id, entersCycle ? "unsafe" : "safe");
      if (entersCycle) unsafeAncestry.add(id);
    }
  }

  const roots: CategoryTreeNode<T>[] = [];

  for (const record of records) {
    const node = nodes.get(record.id)!;
    const parent = record.parentId ? nodes.get(record.parentId) : undefined;
    if (parent && !unsafeAncestry.has(record.id)) parent.children.push(node);
    else roots.push(node);
  }

  const groups = [roots];
  while (groups.length > 0) {
    const items = groups.pop()!;
    items.sort(compareCategories);
    for (const item of items) {
      if (item.children.length > 0) groups.push(item.children);
    }
  }
  return roots;
}

export function flattenCategoryTree<T extends CategoryTreeRecord>(
  roots: CategoryTreeNode<T>[],
): FlatCategoryNode<T>[] {
  const flattened: FlatCategoryNode<T>[] = [];
  const visited = new Set<string>();
  const stack = roots.map((category) => ({ category, depth: 0 })).reverse();
  while (stack.length > 0) {
    const entry = stack.pop()!;
    if (visited.has(entry.category.id)) continue;
    visited.add(entry.category.id);
    flattened.push(entry);
    for (let index = entry.category.children.length - 1; index >= 0; index -= 1) {
      stack.push({ category: entry.category.children[index], depth: entry.depth + 1 });
    }
  }
  return flattened;
}

export function collectCategoryAndDescendantIds<T extends Pick<CategoryTreeRecord, "id" | "parentId" | "isActive">>(
  records: T[],
  startId: string,
  activeOnly = true,
): string[] {
  const recordById = new Map(records.map((record) => [record.id, record]));
  const childrenByParent = new Map<string, string[]>();
  for (const record of records) {
    if (!record.parentId) continue;
    const children = childrenByParent.get(record.parentId) ?? [];
    children.push(record.id);
    childrenByParent.set(record.parentId, children);
  }

  const result: string[] = [];
  const visited = new Set<string>();
  const queue = [startId];
  while (queue.length) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const record = recordById.get(id);
    if (!record) continue;
    if (activeOnly && !record.isActive) continue;
    result.push(id);
    for (const childId of childrenByParent.get(id) ?? []) queue.push(childId);
  }
  return result;
}

export function wouldCreateCategoryCycle<T extends Pick<CategoryTreeRecord, "id" | "parentId">>(
  records: T[],
  categoryId: string,
  proposedParentId: string | null | undefined,
): boolean {
  if (!proposedParentId) return false;
  if (proposedParentId === categoryId) return true;
  const parentById = new Map(records.map((record) => [record.id, record.parentId]));
  const visited = new Set<string>();
  let cursor: string | null | undefined = proposedParentId;
  while (cursor) {
    if (cursor === categoryId || visited.has(cursor)) return true;
    visited.add(cursor);
    cursor = parentById.get(cursor);
  }
  return false;
}

export interface ResolvedCategoryScope<T extends CategoryTreeRecord> {
  requested: T;
  selected: T;
  categoryIds: string[];
}

export function resolveCategoryScope<T extends CategoryTreeRecord>(
  records: T[],
  requestedSlug: string,
  subcategorySlug?: string | null,
): ResolvedCategoryScope<T> | null {
  const activeRecords = records.filter((record) => record.isActive);
  const requested = activeRecords.find((record) => record.slug === requestedSlug);
  if (!requested) return null;

  let selected = requested;
  if (subcategorySlug) {
    const descendantIds = new Set(collectCategoryAndDescendantIds(activeRecords, requested.id).slice(1));
    const normalizedSubcategory = categorySlugify(subcategorySlug);
    const descendants = activeRecords.filter((record) => descendantIds.has(record.id));
    selected = descendants.find((record) => record.slug === subcategorySlug)
      ?? descendants.find((record) => categorySlugify(record.name) === normalizedSubcategory)
      ?? requested;
    if (selected.id === requested.id) return null;
  }

  return {
    requested,
    selected,
    categoryIds: collectCategoryAndDescendantIds(activeRecords, selected.id),
  };
}

export function nextAvailableCategorySlug(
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
