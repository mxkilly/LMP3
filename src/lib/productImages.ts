import { z } from "zod";

export const MAX_PRODUCT_IMAGES = 30;
export const MAX_HOMEPAGE_CATEGORY_IMAGES = 5;
export const MAX_IMAGE_SIZE_BYTES = 4 * 1024 * 1024;
export const MAX_IMAGE_SIZE_LABEL = "4 MiB";

export const productImageSchema = z.object({
  url: z.string().url().max(1000),
  alt: z.string().max(255).optional(),
});

export const productImagesSchema = z
  .array(productImageSchema)
  .max(MAX_PRODUCT_IMAGES, `A product can have at most ${MAX_PRODUCT_IMAGES} images`);

export function mergeHomepageCategoryImages(
  cover: string | null | undefined,
  productImages: Array<string | null | undefined>,
): string[] {
  const candidates = [cover, ...productImages]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value));

  return [...new Set(candidates)].slice(0, MAX_HOMEPAGE_CATEGORY_IMAGES);
}

