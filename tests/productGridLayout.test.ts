import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  productCardImageSizes,
  productGridClassName,
  productGridColumnsForItemCount,
} from "../src/lib/productGridLayout.ts";

async function source(path: string): Promise<string> {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("product counts resolve to balanced shared desktop columns", () => {
  assert.equal(productGridColumnsForItemCount(1), 1);
  assert.equal(productGridColumnsForItemCount(2), 2);
  assert.equal(productGridColumnsForItemCount(3), 3);
  assert.equal(productGridColumnsForItemCount(4), 4);
  assert.equal(productGridColumnsForItemCount(20), 4);
  assert.equal(productGridColumnsForItemCount(Number.NaN), 4);

  assert.match(productGridClassName(3), /sm:grid-cols-3/);
  assert.doesNotMatch(productGridClassName(3), /lg:grid-cols-4/);
  assert.match(productGridClassName(4), /lg:grid-cols-4/);
  assert.match(productGridClassName(4), /gap-y-12/);
  assert.match(productCardImageSizes(3), /33vw/);
  assert.match(productCardImageSizes(4), /25vw/);
});

test("homepage rows delegate layout to ProductGrid without truncating Admin counts", async () => {
  const row = await source("src/components/home/ProductRow.tsx");
  assert.match(row, /<ProductGrid products=\{products\}/);
  assert.doesNotMatch(row, /products\.slice/);
  assert.doesNotMatch(row, /xl:grid-cols-5/);
});

test("all storefront collection and recommendation surfaces use the shared product grid", async () => {
  const listingSurfaces = await Promise.all([
    source("src/app/(store)/category/[slug]/page.tsx"),
    source("src/app/(store)/shop/page.tsx"),
    source("src/app/(store)/search/page.tsx"),
  ]);
  for (const surface of listingSurfaces) assert.match(surface, /<CatalogListing/);

  const directGridSurfaces = await Promise.all([
    source("src/app/(store)/wishlist/page.tsx"),
    source("src/app/(store)/product/[slug]/page.tsx"),
  ]);
  for (const surface of directGridSurfaces) assert.match(surface, /<ProductGrid/);

  const [listing, card, styles] = await Promise.all([
    source("src/components/products/CatalogListing.tsx"),
    source("src/components/products/ProductCard.tsx"),
    source("src/app/globals.css"),
  ]);
  assert.match(listing, /<ProductGrid/);
  assert.match(card, /max-h-\[64%\]/);
  assert.match(card, /object-contain/);
  assert.match(card, /sizes=\{imageSizes\}/);
  assert.match(styles, /@container product-card/);
  assert.match(styles, /grid-template-columns:\s*repeat\(5/);
});
