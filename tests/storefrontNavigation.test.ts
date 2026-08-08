import test from "node:test";
import assert from "node:assert/strict";
import {
  buildStorefrontNavigation,
  planStorefrontNavigationCategories,
  type StorefrontCategoryRecord,
} from "../src/lib/storefrontNavigation.ts";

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
