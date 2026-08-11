import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildCategoryTree,
  flattenCategoryTree,
  type CategoryTreeRecord,
} from "../src/lib/categoryTree.ts";
import {
  buildCategoryMutation,
  createCategoryForm,
  flattenAdminCategoryTree,
  type AdminCategory,
} from "../src/lib/adminCategories.ts";

async function source(path: string): Promise<string> {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

async function pageFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return pageFiles(path);
    return entry.name === "page.tsx" ? [path] : [];
  }));
  return nested.flat();
}

function category(id: string, parentId: string | null = null): AdminCategory {
  return {
    id,
    name: `Category ${id}`,
    slug: `category-${id}`,
    parentId,
    isActive: true,
    sortOrder: 0,
    description: null,
    image: null,
    showOnHomepage: false,
    homepageOrder: 99,
    homepageLabel: null,
    homepageSubtitle: null,
    _count: { products: 0 },
    children: [],
  };
}

test("large and deeply nested category trees are built and flattened iteratively", () => {
  const records: CategoryTreeRecord[] = Array.from({ length: 5_000 }, (_, index) => ({
    id: `category-${index}`,
    name: `Category ${index}`,
    slug: `category-${index}`,
    parentId: index === 0 ? null : `category-${index - 1}`,
    isActive: true,
    sortOrder: index,
  }));

  const tree = buildCategoryTree(records);
  const flattened = flattenCategoryTree(tree);
  assert.equal(tree.length, 1);
  assert.equal(flattened.length, records.length);
  assert.equal(flattened.at(-1)?.depth, records.length - 1);
});

test("Admin category flattening terminates safely when malformed child data repeats", () => {
  const parent = category("parent");
  const child = category("child", parent.id);
  parent.children = [child];
  child.children = [parent];

  const rows = flattenAdminCategoryTree([parent]);
  assert.deepEqual(rows.map((row) => row.category.id), ["parent", "child"]);
});

test("category update payload preserves identity and never turns an edit into a create", () => {
  const existing = category("persistent-id");
  existing.name = "Women";
  existing.slug = "women";
  const form = createCategoryForm(existing);
  form.name = "Womenswear";

  const update = buildCategoryMutation(form, existing.id);
  assert.equal(update.id, existing.id);
  assert.equal(update.name, "Womenswear");
  assert.equal(Object.hasOwn(update, "slug"), false, "established category URLs stay server-owned");
});

test("Categories selection is local state and the navigation editor does not refetch the taxonomy", async () => {
  const [page, navigation] = await Promise.all([
    source("src/app/admin/categories/page.tsx"),
    source("src/components/admin/StoreNavigationManager.tsx"),
  ]);
  const openEdit = page.slice(page.indexOf("function openEdit"), page.indexOf("async function handleSubmit"));
  assert.doesNotMatch(openEdit, /fetch\(|\bload\(/);
  assert.equal((page.match(/fetch\("\/api\/admin\/categories", \{ cache: "no-store", credentials: "same-origin" \}\)/g) ?? []).length, 1);
  assert.doesNotMatch(navigation, /useEffect|cache:\s*"no-store"/);
  assert.match(navigation, /expandedItemId === item\.id/);
  assert.match(navigation, /const NavigationItemCard = memo/);
  assert.match(navigation, /childrenOpen &&/);
});

test("mobile Categories editor preserves React state without viewport listeners or browser globals", async () => {
  const page = await source("src/app/admin/categories/page.tsx");
  assert.match(page, /h-dvh max-h-dvh/);
  assert.match(page, /overflow-y-auto overscroll-contain/);
  assert.match(page, /<ArrowLeft[^>]*\/> Categories/);
  assert.match(page, /id="category-editor-form"/);
  assert.doesNotMatch(page, /window\.innerWidth|matchMedia|addEventListener\("resize"/);
  assert.doesNotMatch(page, /onClick=\{handleSubmit\}/, "the category form has one submit path");
});

test("every authenticated Admin page uses the shared responsive shell", async () => {
  const root = fileURLToPath(new URL("../src/app/admin", import.meta.url));
  const files = await pageFiles(root);
  const exceptions = new Set(["page.tsx", "login/page.tsx"]);
  for (const file of files) {
    const normalized = file.replaceAll("\\", "/");
    const relative = normalized.slice(normalized.indexOf("/src/app/admin/") + "/src/app/admin/".length);
    if (exceptions.has(relative)) continue;
    const content = await readFile(file, "utf8");
    assert.match(content, /AdminShell/, `${relative} must use the shared responsive Admin shell`);
    assert.doesNotMatch(content, /components\/admin\/AdminNav/, `${relative} must not recreate the shell`);
  }
});

test("Admin shell and mobile navigation remain CSS-responsive and Radix-managed", async () => {
  const [shell, navigation, styles] = await Promise.all([
    source("src/components/admin/AdminShell.tsx"),
    source("src/components/admin/AdminNav.tsx"),
    source("src/app/globals.css"),
  ]);
  assert.match(shell, /data-admin-shell/);
  assert.match(shell, /w-0 min-w-0 max-w-full flex-1/);
  assert.match(navigation, /Dialog\.Root open=\{mobileOpen\}/);
  assert.match(navigation, /onNavigate=\{\(\) => setMobileOpen\(false\)\}/);
  assert.match(navigation, /overscroll-contain/);
  assert.doesNotMatch(`${shell}\n${navigation}`, /window\.innerWidth|addEventListener\("resize"/);
  assert.match(styles, /\.admin-long-item/);
  assert.match(styles, /content-visibility:\s*auto/);
});

test("Categories API returns one shared category/navigation document", async () => {
  const route = await source("src/app/api/admin/categories/route.ts");
  assert.match(route, /Promise\.all/);
  assert.match(route, /navigationSetting/);
  assert.match(route, /navigation:\s*\{/);
  assert.match(route, /categories:\s*buildCategoryTree\(categories\)/);
});
