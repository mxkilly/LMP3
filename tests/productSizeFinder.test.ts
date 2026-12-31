import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  hasSizeFinderMeasurements,
  invalidSizeMeasurementLabels,
  genericSizeFinderSupported,
  recommendProductSize,
  type ProductSizeMeasurementInput,
} from "../src/lib/sizeFinder.ts";

async function source(path: string) {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

const measurements: ProductSizeMeasurementInput[] = [
  { sizeLabel: "S", bustCm: 90, waistCm: 74, hipsCm: 96 },
  { sizeLabel: "M", bustCm: 96, waistCm: 80, hipsCm: 102 },
  { sizeLabel: "L", bustCm: 104, waistCm: 88, hipsCm: 110 },
];

test("size recommendations apply deterministic fit ease to real garment girths", () => {
  const body = { bustCm: 88, waistCm: 70, hipsCm: 94 };
  assert.equal(recommendProductSize({ measurements, body, fitPreference: "fitted" }).bestMatch, "S");
  const regular = recommendProductSize({ measurements, body, fitPreference: "regular" });
  assert.equal(regular.status, "recommended");
  assert.equal(regular.bestMatch, "M");
  assert.equal(regular.relaxedAlternative, "L");
  assert.equal(regular.comparedFields, 3);
  assert.equal(regular.confidence, "high");
  assert.equal(recommendProductSize({ measurements, body, fitPreference: "relaxed" }).bestMatch, "L");
});

test("a partial garment row cannot silently satisfy a body field it omits", () => {
  const result = recommendProductSize({
    measurements: [
      { sizeLabel: "S", bustCm: 94 },
      { sizeLabel: "M", bustCm: 98, waistCm: 78 },
    ],
    body: { bustCm: 88, waistCm: 70 },
    fitPreference: "regular",
  });
  assert.equal(result.bestMatch, "M");
  assert.equal(result.comparedFields, 2);
});

test("usual size breaks only a measured tie", () => {
  const tied = recommendProductSize({
    measurements: [
      { sizeLabel: "S", bustCm: 96 },
      { sizeLabel: "M", bustCm: 96 },
    ],
    body: { bustCm: 90 },
    fitPreference: "regular",
    usualSize: "M",
  });
  assert.equal(tied.bestMatch, "M");
  assert.equal(tied.confidence, "limited");
});

test("insufficient measurements and no eligible size never produce a guess", () => {
  assert.deepEqual(
    recommendProductSize({ measurements: [], body: { bustCm: 88 }, fitPreference: "regular" }),
    { status: "insufficient", bestMatch: null, relaxedAlternative: null, comparedFields: 0, confidence: null },
  );
  const noMatch = recommendProductSize({
    measurements,
    body: { bustCm: 140, waistCm: 120, hipsCm: 150 },
    fitPreference: "regular",
  });
  assert.equal(noMatch.status, "no-match");
  assert.equal(noMatch.bestMatch, null);
});

test("recommendations and relaxed alternatives are limited to currently purchasable variant sizes", () => {
  const result = recommendProductSize({
    measurements: [
      { sizeLabel: "S", bustCm: 94 },
      { sizeLabel: "M", bustCm: 98 },
      { sizeLabel: "L", bustCm: 106 },
    ],
    availableSizes: ["M"],
    body: { bustCm: 90 },
    fitPreference: "regular",
  });
  assert.equal(result.bestMatch, "M");
  assert.equal(result.relaxedAlternative, null);

  const unavailableOnly = recommendProductSize({
    measurements: [{ sizeLabel: "XL", bustCm: 108 }],
    availableSizes: ["S", "M"],
    body: { bustCm: 90 },
    fitPreference: "regular",
  });
  assert.equal(unavailableOnly.status, "insufficient");
  assert.equal(unavailableOnly.bestMatch, null);
});

test("Admin measurement labels must match actual variant size labels", () => {
  assert.deepEqual(invalidSizeMeasurementLabels(
    [{ sizeLabel: "s", bustCm: 90 }, { sizeLabel: "XL", bustCm: 108 }],
    [{ size: "S" }, { size: "M" }],
  ), ["XL"]);
  assert.deepEqual(invalidSizeMeasurementLabels([{ sizeLabel: "M", bustCm: 98 }], [{ size: " M " }]), []);
  assert.deepEqual(invalidSizeMeasurementLabels(
    [{ sizeLabel: "m", bustCm: 98 }, { sizeLabel: "2XL", chestCm: 115 }, { sizeLabel: "XS", bustCm: 85 }],
    [{ size: "S, M, L, 2XL" }],
  ), ["XS"]);
});

test("the finder is only offered when an available size has a usable girth", () => {
  assert.equal(hasSizeFinderMeasurements([], ["M"]), false);
  assert.equal(hasSizeFinderMeasurements([{ sizeLabel: "M", inseamCm: 72 }], ["M"]), false);
  assert.equal(hasSizeFinderMeasurements([{ sizeLabel: "M", chestCm: 96 }], ["L"]), false);
  assert.equal(hasSizeFinderMeasurements([{ sizeLabel: "m", chestCm: 96 }], ["M"]), true);
  assert.equal(hasSizeFinderMeasurements([{ sizeLabel: "M", chestCm: 301 }], ["M"]), false);
});

test("size finder is offered on garments and withheld from accessories", () => {
  // Garments, however they are filed.
  assert.equal(genericSizeFinderSupported(["Women", "Dresses"], "Cute denim dress"), true);
  assert.equal(genericSizeFinderSupported(["Men"], "Polo Long Sleeve"), true);
  assert.equal(genericSizeFinderSupported(["Ankara"], "Premium Senator fabric"), true);
  assert.equal(genericSizeFinderSupported(["Curve+"], "Heavy denim jeans"), true);
  assert.equal(genericSizeFinderSupported(["Streetwear"], "Sweet sweaters"), true);
  assert.equal(genericSizeFinderSupported(["Kids"], "Kids two piece"), true);

  // Accessories are withheld even when they sit inside an apparel department,
  // which is exactly how the catalog files them.
  assert.equal(genericSizeFinderSupported(["Men"], "Authentic Wristwatches"), false);
  assert.equal(genericSizeFinderSupported(["Men"], "Authentic G-shocks"), false);
  assert.equal(genericSizeFinderSupported(["Wristwatches"], "Classic dial"), false);
  assert.equal(genericSizeFinderSupported(["Women"], "Comfy Heels"), false);
  assert.equal(genericSizeFinderSupported(["Women"], "Floral comfy slippers"), false);
  assert.equal(genericSizeFinderSupported(["Shoes"], "Pretty heels"), false);
  assert.equal(genericSizeFinderSupported(["Bags"], "Combo deal"), false);
  assert.equal(genericSizeFinderSupported(["Kids"], "Unisex kids footwear"), false);
  assert.equal(genericSizeFinderSupported(["Women", "Bras & Lingerie"], "Bralette"), false);
  assert.equal(genericSizeFinderSupported(["Underwear"]), false);

  // Wardrobe-adjacent wording must not trip the accessory filter.
  assert.equal(genericSizeFinderSupported(["Men"], "Baggy jeans"), true);

  // Nothing to go on means no recommendation rather than a guess.
  assert.equal(genericSizeFinderSupported([], ""), false);
});

test("Admin and storefront wiring store garment measurements without a customer profile", async () => {
  const [form, createRoute, updateRoute, productPage, component, schema] = await Promise.all([
    source("src/components/admin/ProductForm.tsx"),
    source("src/app/api/admin/products/route.ts"),
    source("src/app/api/admin/products/[id]/route.ts"),
    source("src/app/(store)/product/[slug]/page.tsx"),
    source("src/components/products/SizeFinder.tsx"),
    source("prisma/schema.prisma"),
  ]);
  assert.match(form, /Full garment circumference/i);
  assert.match(form, /sizeMeasurements/);
  assert.match(createRoute, /sizeMeasurements/);
  assert.match(updateRoute, /productSizeMeasurement/);
  assert.match(productPage, /Find Your Size/);
  assert.match(productPage, /View Size Guide/);
  // The button must be gated, not merely present: SizeFinder refusing to
  // recommend internally is not enough, because the button used to appear on
  // any product carrying size strings — including watches and heels.
  assert.match(productPage, /genericSizeFinderSupported/);
  assert.match(productPage, /sizeFinderSupported &&/);
  assert.match(component, /recordProductInteraction\(productId, "SIZE_FINDER"\)/);
  assert.match(component, /availableSizes/);
  assert.match(component, /enough garment measurements/i);
  assert.match(component, /type SizeFinderStep = "intro" \| "measure"/);
  assert.match(component, /How it works/i);
  assert.match(component, /Get Started/);
  assert.match(component, /Personalized fit is not available for this item yet/);
  assert.match(component, /Use Listed Sizes/);
  assert.match(component, /setStep\("intro"\)/);
  assert.match(component, /setBody\(\{\}\)/);
  assert.doesNotMatch(component, /localStorage|sessionStorage/);
  assert.match(createRoute, /invalidSizeMeasurementLabels/);
  assert.match(updateRoute, /invalidSizeMeasurementLabels/);
  assert.match(schema, /model ProductSizeMeasurement/);
  assert.doesNotMatch(schema, /model (?:FitProfile|CustomerMeasurement)/);
});
