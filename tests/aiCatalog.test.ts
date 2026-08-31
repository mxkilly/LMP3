import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  canonicalProductPath,
  composeOutfitFromMatches,
  effectiveVariantPrice,
  mapCatalogProduct,
  matchingCatalogVariants,
  roundCatalogMoney,
  scoreCatalogProduct,
  type CatalogSourceProduct,
} from "../src/lib/ai/catalog.ts";
import type { AiCatalogMatch, AiCatalogProduct, AiOutfitSlot } from "../src/lib/ai/types.ts";

function source(overrides: Partial<CatalogSourceProduct> = {}): CatalogSourceProduct {
  return {
    id: "cm0000000000000000000001",
    name: "Formal Wedding Midi Dress",
    slug: "formal-wedding-midi-dress",
    description: "An elegant midi dress for formal occasions.",
    price: 100,
    comparePrice: 150,
    tags: "dress,wedding,formal,midi",
    fabric: "Satin",
    careGuide: "Hand wash",
    isActive: true,
    isFeatured: false,
    isNew: true,
    isTrending: false,
    createdAt: "2026-08-28T00:00:00.000Z",
    category: { id: "cat-dresses", name: "Dresses", slug: "dresses" },
    images: [
      { url: "https://example.com/dress.webp", alt: "Black midi dress", position: 0 },
      { url: "http://insecure.example.com/dress.jpg", alt: null, position: 1 },
    ],
    variants: [
      { id: "var-s-black", size: "S", color: "Black", colorHex: "#111111", swatchImageUrl: null, stock: 2, price: null, isActive: true },
      { id: "var-m-black-empty", size: "M", color: "Black", colorHex: "#111111", swatchImageUrl: null, stock: 0, price: 95, isActive: true },
      { id: "var-s-red-archived", size: "S", color: "Red", colorHex: "#ff0000", swatchImageUrl: null, stock: 10, price: 80, isActive: false },
      { id: "var-m-blue", size: "M", color: "Blue", colorHex: "#0000ff", swatchImageUrl: null, stock: 1, price: 90, isActive: true },
    ],
    ...overrides,
  };
}

function product(overrides: Partial<CatalogSourceProduct> = {}): AiCatalogProduct {
  const mapped = mapCatalogProduct(source(overrides));
  assert.ok(mapped, "fixture must map to an active purchasable product");
  return mapped;
}

function match(item: AiCatalogProduct, score = 50): AiCatalogMatch {
  return { product: item, score, reasons: ["Grounded catalog match"] };
}

test("catalog mapping exposes only active in-stock variants and effective prices", () => {
  const mapped = product();
  assert.deepEqual(mapped.inventory.variants.map((variant) => variant.id), ["var-s-black", "var-m-blue"]);
  assert.equal(mapped.inventory.totalStock, 3);
  assert.deepEqual(mapped.inventory.availableSizes, ["S", "M"]);
  assert.deepEqual(mapped.inventory.availableColors, ["Black", "Blue"]);
  assert.equal(mapped.price.min, 90);
  assert.equal(mapped.price.max, 100);
  assert.equal(mapped.price.isRange, true);
  assert.equal(mapped.price.compareAt, 150);
  assert.equal(mapped.inventory.variants.find((variant) => variant.id === "var-m-blue")?.unitPrice, 90);
  assert.equal(mapped.canonicalPath, "/product/formal-wedding-midi-dress");
  assert.equal(mapped.images.length, 1, "mixed-content image URLs must not be sent to the assistant UI");
  assert.equal("sku" in mapped.inventory.variants[0], false);
});

test("inactive products and products without an active stocked variant are not mapped", () => {
  assert.equal(mapCatalogProduct(source({ isActive: false })), null);
  assert.equal(mapCatalogProduct(source({ variants: source().variants.map((variant) => ({ ...variant, stock: 0 })) })), null);
});

test("money and canonical product paths remain server-derived", () => {
  assert.equal(effectiveVariantPrice(100, 89.999), 90);
  assert.equal(effectiveVariantPrice(100, null), 100);
  assert.equal(roundCatalogMoney(0.1 + 0.2), 0.3);
  assert.equal(canonicalProductPath("black dress"), "/product/black%20dress");
  assert.throws(() => effectiveVariantPrice(0, null));
});

test("size and budget constraints must be satisfied by the same exact variant", () => {
  const mapped = product({
    price: 100,
    comparePrice: null,
    variants: [
      { id: "small-cheap", size: "S", color: "Black", colorHex: "#111111", swatchImageUrl: null, stock: 2, price: 100, isActive: true },
      { id: "medium-expensive", size: "M", color: "Black", colorHex: "#111111", swatchImageUrl: null, stock: 2, price: 500, isActive: true },
    ],
  });
  assert.deepEqual(matchingCatalogVariants(mapped, { size: "M", colors: ["Black"], maxPrice: 300 }), []);
  assert.deepEqual(
    matchingCatalogVariants(mapped, { size: "M", colors: ["Black"], maxPrice: 500 }).map((variant) => variant.id),
    ["medium-expensive"],
  );
});

test("controlled occasion, size and color signals score grounded products without overriding avoid colors", () => {
  const weddingSource = source();
  const mapped = product();
  const wedding = scoreCatalogProduct(weddingSource, mapped, {
    occasion: "wedding",
    query: "formal dress",
    size: "S",
    colors: ["Black"],
  });
  const unrelated = scoreCatalogProduct(source({
    name: "Casual Cotton T-Shirt",
    description: "Everyday basic",
    tags: "casual,tshirt,weekend",
    category: { id: "cat-tops", name: "Tops", slug: "tops" },
  }), mapped, { occasion: "wedding", query: "formal dress" });
  const avoided = scoreCatalogProduct(weddingSource, mapped, { avoidColors: ["black"] });

  assert.ok(wedding.score > unrelated.score);
  assert.ok(wedding.reasons.some((reason) => reason.includes("wedding")));
  assert.ok(wedding.reasons.some((reason) => reason.includes("Available in S")));
  assert.ok(avoided.score < -500, "an explicitly avoided available color must reject the candidate");
});

test("outfit totals are marked starting until every exact variant is resolved", () => {
  const dress = product({
    id: "cm0000000000000000000010",
    slug: "dress",
    variants: [
      { id: "dress-s", size: "S", color: "Black", colorHex: "#111111", swatchImageUrl: null, stock: 2, price: 250, isActive: true },
      { id: "dress-m", size: "M", color: "Black", colorHex: "#111111", swatchImageUrl: null, stock: 2, price: 275, isActive: true },
    ],
  });
  const shoes = product({
    id: "cm0000000000000000000011",
    name: "Elegant Heels",
    slug: "heels",
    price: 180,
    comparePrice: null,
    category: { id: "cat-shoes", name: "Shoes", slug: "shoes" },
    variants: [
      { id: "shoe-38", size: "38", color: "Black", colorHex: "#111111", swatchImageUrl: null, stock: 2, price: null, isActive: true },
      { id: "shoe-39", size: "39", color: "Black", colorHex: "#111111", swatchImageUrl: null, stock: 2, price: null, isActive: true },
    ],
  });
  const bag = product({
    id: "cm0000000000000000000012",
    name: "Evening Bag",
    slug: "evening-bag",
    price: 120,
    comparePrice: null,
    category: { id: "cat-bags", name: "Bags", slug: "bags" },
    variants: [
      { id: "bag-black", size: null, color: "Black", colorHex: "#111111", swatchImageUrl: null, stock: 3, price: null, isActive: true },
    ],
  });
  const candidates: Partial<Record<AiOutfitSlot, AiCatalogMatch[]>> = {
    main: [match(dress)],
    shoes: [match(shoes)],
    bag: [match(bag)],
  };
  const starting = composeOutfitFromMatches({
    occasion: "wedding",
    clothingSize: "M",
    slots: ["main", "shoes", "bag"],
  }, candidates);
  assert.equal(starting.complete, true);
  assert.equal(starting.requiresSelection, true);
  assert.equal(starting.totalKind, "starting");
  assert.equal(starting.exactTotal, null);
  assert.equal(starting.startingTotal, 575);
  assert.equal(starting.items.find((item) => item.slot === "shoes")?.selectedVariant, null);

  const exact = composeOutfitFromMatches({
    occasion: "wedding",
    clothingSize: "M",
    shoeSize: "38",
    colors: ["Black"],
    slots: ["main", "shoes", "bag"],
  }, candidates);
  assert.equal(exact.complete, true);
  assert.equal(exact.requiresSelection, false);
  assert.equal(exact.totalKind, "exact");
  assert.equal(exact.exactTotal, 575);
});

test("outfit composition never exceeds a requested budget or duplicates a product", () => {
  const expensive = product({ id: "cm0000000000000000000020", slug: "expensive", price: 500, comparePrice: null, variants: [{ id: "expensive-one", size: null, color: null, colorHex: null, swatchImageUrl: null, stock: 1, price: null, isActive: true }] });
  const affordable = product({ id: "cm0000000000000000000021", slug: "affordable", price: 300, comparePrice: null, variants: [{ id: "affordable-one", size: null, color: null, colorHex: null, swatchImageUrl: null, stock: 1, price: null, isActive: true }] });
  const shoes = product({ id: "cm0000000000000000000022", slug: "shoes", price: 200, comparePrice: null, variants: [{ id: "shoes-one", size: null, color: null, colorHex: null, swatchImageUrl: null, stock: 1, price: null, isActive: true }] });
  const bag = product({ id: "cm0000000000000000000023", slug: "bag", price: 100, comparePrice: null, variants: [{ id: "bag-one", size: null, color: null, colorHex: null, swatchImageUrl: null, stock: 1, price: null, isActive: true }] });
  const result = composeOutfitFromMatches({
    occasion: "dinner",
    budgetTotal: 650,
    slots: ["main", "shoes", "bag"],
  }, {
    main: [match(expensive, 100), match(affordable, 80)],
    shoes: [match(shoes, 50)],
    bag: [match(bag, 50), match(affordable, 500)],
  });

  assert.equal(result.complete, true);
  assert.equal(result.startingTotal, 600);
  assert.equal(result.withinBudget, true);
  assert.equal(result.items.find((item) => item.slot === "main")?.product.id, affordable.id);
  assert.equal(new Set(result.items.map((item) => item.product.id)).size, result.items.length);
});

test("catalog tool source contracts remain strict, bounded and read-only", async () => {
  const [catalog, tools, types] = await Promise.all([
    readFile(new URL("../src/lib/ai/catalog.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/lib/ai/catalogTools.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/lib/ai/types.ts", import.meta.url), "utf8"),
  ]);

  assert.match(catalog, /isActive:\s*true,\s*stock:\s*\{\s*gt:\s*0\s*\}/);
  assert.match(catalog, /variant\.price/);
  assert.match(catalog, /canonicalProductPath/);
  assert.match(catalog, /MAX_CATALOG_CANDIDATES/);
  assert.doesNotMatch(`${catalog}\n${tools}`, /useCart|CartContext|localStorage|paymentStatus|orderStatus/);
  assert.doesNotMatch(tools, /Prisma|rawQuery|\$queryRaw|\$executeRaw/);
  assert.match(tools, /AI_CATALOG_TOOL_DEFINITIONS/);
  assert.match(tools, /additionalProperties:\s*false/);
  assert.match(tools, /strict:\s*true/g);
  assert.match(tools, /\.strict\(\)/);
  for (const name of [
    "search_products",
    "get_product",
    "get_product_variants",
    "check_inventory",
    "find_similar_products",
    "find_products_by_occasion",
    "find_products_by_budget",
    "find_matching_accessories",
    "build_outfit",
  ]) {
    assert.match(tools, new RegExp(`name: "${name}"`));
  }
  assert.match(types, /totalKind:\s*"exact" \| "starting"/);
  assert.match(types, /exactTotal:\s*number \| null/);
});
