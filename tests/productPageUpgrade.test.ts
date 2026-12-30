import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function source(path: string) {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("the upgraded product page retains commerce and product-information safeguards", async () => {
  const page = await source("src/app/(store)/product/[slug]/page.tsx");
  assert.match(page, /findExactVariant\(product\.variants/);
  assert.match(page, /selectedVariant\.stock > 0/);
  assert.match(page, /disabled=\{!canAddToCart\}/);
  assert.match(page, /product\.comparePrice/);
  assert.match(page, /Only a few left/);
  assert.match(page, /Notify me when available/);
  assert.match(page, /ProductReviews/);
  assert.match(page, /wishlisted/);
  assert.match(page, /ProductShare/);
  assert.match(page, /Product Details/);
  assert.match(page, /Shipping &amp; Delivery/);
  assert.match(page, /Returns/);
});

test("the premium composition is balanced, sticky on desktop, and preserves mobile cart access", async () => {
  const page = await source("src/app/(store)/product/[slug]/page.tsx");
  assert.match(page, /md:sticky/);
  assert.match(page, /md:top-2[04]/);
  assert.match(page, /w-full[^\"]*rounded-full/);
  assert.match(page, /sticky mobile add-to-cart bar/i);
  assert.match(page, /ProductGallery/);
  assert.match(page, /ProductVisualization/);
  assert.match(page, /SizeFinder/);
  const mainIndex = page.indexOf("{/* Main content */}");
  // The heading carries a trailing clause, so match on the stable prefix.
  const relatedIndex = page.indexOf("{/* Related products");
  assert.ok(mainIndex >= 0 && relatedIndex > mainIndex, "recommendations remain below the product decision area");
});

test("interactive product actions retain accessible targets and dialog semantics", async () => {
  const [page, gallery, share, sizeFinder, visualization] = await Promise.all([
    source("src/app/(store)/product/[slug]/page.tsx"),
    source("src/components/products/ProductGallery.tsx"),
    source("src/components/products/ProductShare.tsx"),
    source("src/components/products/SizeFinder.tsx"),
    source("src/components/products/ProductVisualization.tsx"),
  ]);
  assert.match(page, /min-h-1[14]/);
  assert.match(gallery, /h-11/);
  assert.match(share, /h-11/);
  assert.match(sizeFinder, /Dialog\.Content/);
  assert.match(visualization, /Dialog\.Content/);
  assert.match(sizeFinder, /not saved/);
  assert.match(visualization, /No customer photo is requested or used/);
});
