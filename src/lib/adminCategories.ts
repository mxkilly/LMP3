export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  sortOrder: number;
  description?: string | null;
  image?: string | null;
  parentId: string | null;
  showOnHomepage: boolean;
  homepageOrder: number;
  homepageLabel?: string | null;
  homepageSubtitle?: string | null;
  _count: { products: number };
  children: AdminCategory[];
}

export interface AdminCategoryRow {
  category: AdminCategory;
  depth: number;
  parentName: string | null;
}

export interface CategoryFormState {
  name: string;
  description: string;
  sortOrder: string;
  parentId: string;
  image: string;
  showOnHomepage: boolean;
  homepageOrder: string;
  homepageLabel: string;
  homepageSubtitle: string;
}

export function createEmptyCategoryForm(): CategoryFormState {
  return {
    name: "",
    description: "",
    sortOrder: "0",
    parentId: "",
    image: "",
    showOnHomepage: false,
    homepageOrder: "99",
    homepageLabel: "",
    homepageSubtitle: "",
  };
}

export function createCategoryForm(category: AdminCategory): CategoryFormState {
  return {
    name: category.name,
    description: category.description ?? "",
    sortOrder: String(category.sortOrder),
    parentId: category.parentId ?? "",
    image: category.image ?? "",
    showOnHomepage: category.showOnHomepage,
    homepageOrder: String(category.homepageOrder),
    homepageLabel: category.homepageLabel ?? "",
    homepageSubtitle: category.homepageSubtitle ?? "",
  };
}

export function flattenAdminCategoryTree(roots: AdminCategory[]): AdminCategoryRow[] {
  const rows: AdminCategoryRow[] = [];
  const visited = new Set<string>();
  const stack = roots
    .map((category) => ({ category, depth: 0, parentName: null as string | null }))
    .reverse();

  while (stack.length > 0) {
    const entry = stack.pop()!;
    if (visited.has(entry.category.id)) continue;
    visited.add(entry.category.id);
    rows.push(entry);

    for (let index = entry.category.children.length - 1; index >= 0; index -= 1) {
      stack.push({
        category: entry.category.children[index],
        depth: entry.depth + 1,
        parentName: entry.category.name,
      });
    }
  }

  return rows;
}

export function collectUnavailableParentIds(category: AdminCategory | null): Set<string> {
  const ids = new Set<string>();
  if (!category) return ids;

  const stack = [category];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (ids.has(current.id)) continue;
    ids.add(current.id);
    stack.push(...current.children);
  }
  return ids;
}

export function buildCategoryMutation(form: CategoryFormState, categoryId?: string) {
  return {
    name: form.name.trim(),
    description: form.description.trim() || undefined,
    sortOrder: Number.parseInt(form.sortOrder, 10) || 0,
    parentId: form.parentId || null,
    image: form.image.trim() || null,
    showOnHomepage: form.showOnHomepage,
    homepageOrder: Number.parseInt(form.homepageOrder, 10) || 99,
    homepageLabel: form.homepageLabel.trim() || undefined,
    homepageSubtitle: form.homepageSubtitle.trim() || undefined,
    ...(categoryId ? { id: categoryId } : {}),
  };
}
