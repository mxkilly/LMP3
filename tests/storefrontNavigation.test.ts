import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDefaultStorefrontNavigationConfig,
  buildStorefrontNavigation,
  parseStorefrontNavigationConfig,
  planStorefrontNavigationCategories,
  resolveConfiguredStorefrontNavigation,
  storefrontNavigationIssues,
  type StorefrontNavigationConfig,
  type StorefrontCategoryRecord,
} from "../src/lib/storefrontNavigation.ts";
import { readFile } from "node:fs/promises";

test("storefront navigation exposes only the approved taxonomy", () => {
  const records: StorefrontCategoryRecord[] = [
    { id: "headbands", name: "Headbands", slug: "headbands", parentId: null },
    { id: "ladies-bags", name: "Ladies Bags", slug: "ladies-bags", parentId: null },
  ];
  const navigation = buildStorefrontNavigation(records);
  assert.deepEqual(navigation.map((item) => item.name), [
    "Women", "Curve+", "Men", "Kids", "Shoes", "Bags", "Ankara", "Sale",
  ]);
  assert.deepEqual(navigation[0].children.map((item) => item.name), [
    "Dresses", "Tops", "Jeans", "Sets", "Party Wear",
  ]);
  assert.equal(navigation.some((item) => item.name === "Headbands"), false);
  assert.equal(navigation.some((item) => item.name === "Ladies Bags"), false);
});

test("storefront category repair is idempotent and preserves working slugs", () => {
  const initial: StorefrontCategoryRecord[] = [
    { id: "women", name: "Women", slug: "womens-fashion", parentId: null },
    { id: "women-tops", name: "Tops", slug: "tops", parentId: "women" },
    { id: "ankara", name: "Ankara-Inspired", slug: "ankara-inspired", parentId: null },
    { id: "unrelated", name: "Wristwatches", slug: "wristwatches", parentId: null },
  ];
  const firstPlan = planStorefrontNavigationCategories(initial);
  assert.equal(firstPlan.find((node) => node.key === "women")?.slug, "womens-fashion");
  assert.equal(firstPlan.find((node) => node.key === "women.tops")?.slug, "tops");
  assert.equal(firstPlan.find((node) => node.key === "ankara")?.slug, "ankara-inspired");

  const repaired = [...initial];
  for (const node of firstPlan.filter((candidate) => !candidate.existingId)) {
    const parent = node.parentKey ? firstPlan.find((candidate) => candidate.key === node.parentKey) : null;
    const parentRecord = parent
      ? repaired.find((record) => record.id === parent.existingId || record.slug === parent.slug)
      : null;
    repaired.push({
      id: `created:${node.key}`,
      name: node.name,
      slug: node.slug,
      parentId: parentRecord?.id ?? null,
    });
  }

  assert.equal(planStorefrontNavigationCategories(repaired).every((node) => node.existingId), true);
  assert.equal(repaired.some((record) => record.id === "unrelated"), true);
});

test("duplicate child names resolve to parent-aware canonical navigation links", () => {
  const plan = planStorefrontNavigationCategories([]);
  assert.equal(plan.find((node) => node.key === "women.tops")?.slug, "women-tops");
  assert.equal(plan.find((node) => node.key === "curve-plus.tops")?.slug, "curve-plus-tops");

  const navigation = buildStorefrontNavigation([]);
  assert.equal(navigation[0].children[1].href, "/category/women?sub=tops");
  assert.equal(navigation[1].children[1].href, "/category/curve-plus?sub=tops");
});

const managedCategories: StorefrontCategoryRecord[] = [
  { id: "women", name: "Women", slug: "women", parentId: null, isActive: true },
  { id: "dresses", name: "Dresses", slug: "women-dresses", parentId: "women", isActive: true },
  { id: "tops", name: "Tops", slug: "women-tops", parentId: "women", isActive: true },
  { id: "men", name: "Men", slug: "men", parentId: null, isActive: true },
  { id: "inactive", name: "Archived", slug: "archived", parentId: null, isActive: false },
];

function managedConfig(): StorefrontNavigationConfig {
  return {
    version: 1,
    items: [
      {
        id: "women-menu",
        label: "Ladies",
        destination: { type: "category", categoryId: "women" },
        visible: true,
        highlighted: false,
        dropdownEnabled: true,
        childCategoryIds: ["tops", "dresses"],
      },
      {
        id: "men-menu",
        label: "Menswear",
        destination: { type: "category", categoryId: "men" },
        visible: false,
        highlighted: false,
        dropdownEnabled: false,
        childCategoryIds: [],
      },
      {
        id: "sale-menu",
        label: "Offers",
        destination: { type: "internal", key: "sale" },
        visible: true,
        highlighted: true,
        dropdownEnabled: false,
        childCategoryIds: [],
      },
    ],
  };
}

test("managed navigation can add, rename, hide, reorder and highlight without mutating categories", () => {
  const recordsBefore = structuredClone(managedCategories);
  const config = managedConfig();
  config.items.splice(1, 0, {
    id: "new-in-menu",
    label: "Just In",
    destination: { type: "internal", key: "new-in" },
    visible: true,
    highlighted: false,
    dropdownEnabled: false,
    childCategoryIds: [],
  });

  const result = resolveConfiguredStorefrontNavigation(config, managedCategories);
  assert.deepEqual(result.navigation.map((item) => item.name), ["Ladies", "Just In", "Offers"]);
  assert.deepEqual(result.navigation[0].children.map((item) => item.name), ["Tops", "Dresses"]);
  assert.equal(result.navigation[2].highlighted, true);
  assert.equal(result.navigation.some((item) => item.name === "Menswear"), false);
  assert.deepEqual(managedCategories, recordsBefore, "navigation edits must not rename or delete category/product data");
  assert.equal(managedCategories[0].name, "Women", "display-label changes must not rename the category");
});

test("invalid, deleted and inactive category references fail gracefully", () => {
  const config = managedConfig();
  config.items[0].childCategoryIds = ["tops", "tops", "men", "deleted-child"];
  config.items[1].visible = true;
  config.items[1].destination = { type: "category", categoryId: "deleted-parent" };
  config.items.push({
    id: "inactive-menu",
    label: "Archived",
    destination: { type: "category", categoryId: "inactive" },
    visible: true,
    highlighted: false,
    dropdownEnabled: false,
    childCategoryIds: [],
  });

  const issues = storefrontNavigationIssues(config, managedCategories);
  assert.equal(issues.some((issue) => issue.code === "duplicate-child"), true);
  assert.equal(issues.some((issue) => issue.code === "invalid-child"), true);
  assert.equal(issues.some((issue) => issue.code === "missing-category"), true);
  assert.equal(issues.some((issue) => issue.code === "inactive-category"), true);

  const navigation = resolveConfiguredStorefrontNavigation(config, managedCategories).navigation;
  assert.equal(navigation.some((item) => item.id === "men-menu"), false, "deleted targets are omitted");
  assert.equal(navigation.some((item) => item.id === "inactive-menu"), false, "inactive targets are omitted");
  assert.deepEqual(navigation[0].children.map((item) => item.name), ["Tops"]);
});

test("configured navigation round-trips as one validated document and defaults remain canonical", () => {
  const config = managedConfig();
  assert.deepEqual(parseStorefrontNavigationConfig(JSON.stringify(config)), config);
  assert.equal(parseStorefrontNavigationConfig({ version: 1, items: [{ label: "Broken" }] }), null);

  const defaultConfig = buildDefaultStorefrontNavigationConfig(managedCategories);
  assert.deepEqual(defaultConfig.items.map((item) => item.label), [
    "Women", "Curve+", "Men", "Kids", "Shoes", "Bags", "Ankara", "Sale",
  ]);
  assert.equal(defaultConfig.items.at(-1)?.highlighted, true);
});

test("navigation writes require Admin auth and desktop/mobile share overflow-safe input", async () => {
  const [route, header, storeLayout] = await Promise.all([
    readFile(new URL("../src/app/api/admin/storefront-navigation/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/components/layout/Header.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/app/(store)/layout.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(route, /if \(!\(await getAdminSession\(\)\)\)/);
  assert.match(route, /status:\s*401/);
  assert.match(route, /siteSetting\.upsert/);
  assert.match(storeLayout, /<Header categories=\{navigation\}/);
  assert.match(header, /<DesktopNavigation\s+categories=\{categories\}/);
  assert.match(header, /categories\.map\(\(cat\)/, "mobile navigation consumes the same categories prop");
  assert.match(header, /categories\.slice\(directEnd/, "excess desktop items remain available under More");
  assert.match(header, /data-shared-mega-menu/, "one shared full-width mega menu serves every category");
  assert.match(header, /MEGA_MENU_HEIGHT = 388/, "the shared mega menu holds a consistent 388px height");
  assert.match(header, /overflow-y-auto/, "mega menu content scrolls when it exceeds the available height");
});
