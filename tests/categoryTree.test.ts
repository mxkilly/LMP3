import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCategoryTree,
  collectCategoryAndDescendantIds,
  flattenCategoryTree,
  nextAvailableCategorySlug,
  resolveCategoryScope,
  wouldCreateCategoryCycle,
  type CategoryTreeRecord,
} from "../src/lib/categoryTree.ts";

const categories: CategoryTreeRecord[] = [
  { id: "women", name: "Women", slug: "women", parentId: null, isActive: true, sortOrder: 1 },
  { id: "women-tops", name: "Tops", slug: "women-tops", parentId: "women", isActive: true, sortOrder: 1 },
  { id: "women-evening", name: "Evening Tops", slug: "women-evening-tops", parentId: "women-tops", isActive: true, sortOrder: 1 },
  { id: "curve", name: "Curve+", slug: "curve-plus", parentId: null, isActive: true, sortOrder: 2 },
  { id: "curve-tops", name: "Tops", slug: "curve-plus-tops", parentId: "curve", isActive: true, sortOrder: 1 },
  { id: "hidden", name: "Hidden", slug: "hidden", parentId: "women", isActive: false, sortOrder: 2 },
];

test("builds and flattens a deterministic category hierarchy", () => {
  const tree = buildCategoryTree(categories);
  assert.deepEqual(tree.map((category) => category.id), ["women", "curve"]);
  assert.deepEqual(flattenCategoryTree(tree).map(({ category, depth }) => [category.id, depth]), [
    ["women", 0], ["women-tops", 1], ["women-evening", 2], ["hidden", 1], ["curve", 0], ["curve-tops", 1],
  ]);
});

test("collects active descendants and terminates safely when cycles exist", () => {
  assert.deepEqual(collectCategoryAndDescendantIds(categories, "women"), ["women", "women-tops", "women-evening"]);
  const cyclic = [
    { ...categories[0], parentId: "women-tops" },
    categories[1],
  ];
  assert.deepEqual(collectCategoryAndDescendantIds(cyclic, "women"), ["women", "women-tops"]);
});

test("detects self-parenting and descendant cycles", () => {
  assert.equal(wouldCreateCategoryCycle(categories, "women", "women"), true);
  assert.equal(wouldCreateCategoryCycle(categories, "women", "women-evening"), true);
  assert.equal(wouldCreateCategoryCycle(categories, "women-tops", "curve"), false);
});

test("resolves duplicate visible child names within the requested parent", () => {
  const women = resolveCategoryScope(categories, "women", "tops");
  const curve = resolveCategoryScope(categories, "curve-plus", "tops");
  assert.equal(women?.selected.slug, "women-tops");
  assert.equal(curve?.selected.slug, "curve-plus-tops");
  assert.deepEqual(women?.categoryIds, ["women-tops", "women-evening"]);
});

test("supports direct canonical child URLs and parent descendant aggregation", () => {
  assert.deepEqual(resolveCategoryScope(categories, "women")?.categoryIds, ["women", "women-tops", "women-evening"]);
  assert.deepEqual(resolveCategoryScope(categories, "women-tops")?.categoryIds, ["women-tops", "women-evening"]);
});

test("generates deterministic globally unique parent-aware child slugs", () => {
  const used = ["women-tops", "curve-plus-tops"];
  assert.equal(nextAvailableCategorySlug("Curve+", null, []), "curve-plus");
  assert.equal(nextAvailableCategorySlug("Tops", "men", used), "men-tops");
  assert.equal(nextAvailableCategorySlug("Tops", "women", used), "women-tops-2");
});
