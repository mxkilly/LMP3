import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_HOMEPAGE_CATEGORY_IMAGES,
  MAX_IMAGE_SIZE_BYTES,
  MAX_PRODUCT_IMAGES,
  mergeHomepageCategoryImages,
  productImagesSchema,
} from "../src/lib/productImages.ts";

function images(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    url: `https://example.com/image-${index + 1}.jpg`,
    alt: `Image ${index + 1}`,
  }));
}

test("product image validation accepts 30 images and rejects image 31", () => {
  assert.equal(MAX_PRODUCT_IMAGES, 30);
  assert.equal(productImagesSchema.safeParse(images(30)).success, true);
  assert.equal(productImagesSchema.safeParse(images(31)).success, false);
});

test("the shared upload size is exactly 4 MiB", () => {
  assert.equal(MAX_IMAGE_SIZE_BYTES, 4 * 1024 * 1024);
});

test("homepage category media puts the cover first, deduplicates, and caps at five", () => {
  const result = mergeHomepageCategoryImages("cover.jpg", [
    "product-1.jpg", "cover.jpg", "product-2.jpg", "product-3.jpg", "product-4.jpg", "product-5.jpg",
  ]);
  assert.deepEqual(result, ["cover.jpg", "product-1.jpg", "product-2.jpg", "product-3.jpg", "product-4.jpg"]);
  assert.equal(result.length, MAX_HOMEPAGE_CATEGORY_IMAGES);
});

