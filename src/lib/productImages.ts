import { z } from "zod";

export const MAX_PRODUCT_IMAGES = 30;
export const MAX_HOMEPAGE_CATEGORY_IMAGES = 5;
export const MAX_IMAGE_SIZE_BYTES = 4 * 1024 * 1024;
export const MAX_IMAGE_SIZE_LABEL = "4 MiB";

export type ProductImageStatus = "pending" | "uploading" | "uploaded" | "failed";

export interface ProductImageRow {
  id: string;
  url: string;
  originalUrl?: string;
  backgroundRemoved?: boolean;
  processedAccepted?: boolean;
  alt: string;
  status: ProductImageStatus;
  file?: File;
  previewUrl?: string;
  error?: string;
}

function productImageId(prefix = "image") {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createUploadedProductImage(
  url: string,
  alt = "",
  id?: string,
  processing?: { originalUrl?: string | null; backgroundRemoved?: boolean },
): ProductImageRow {
  return {
    id: id ?? productImageId("uploaded"),
    url,
    originalUrl: processing?.originalUrl || undefined,
    backgroundRemoved: processing?.backgroundRemoved ?? false,
    processedAccepted: true,
    alt,
    status: "uploaded",
  };
}

export function countProductImages(images: ProductImageRow[]) {
  return images.filter((image) => Boolean(image.url.trim() || image.file)).length;
}

export function hasUnresolvedProductImages(images: ProductImageRow[]) {
  return images.some((image) => Boolean(image.url.trim() || image.file) && (
    image.status !== "uploaded" || (image.backgroundRemoved && image.processedAccepted === false)
  ));
}

export function serializeProductImages(images: ProductImageRow[]) {
  return images.reduce<Array<{ url: string; originalUrl?: string; backgroundRemoved: boolean; alt?: string }>>((serialized, image) => {
    if (image.status !== "uploaded" || !image.url.trim()) return serialized;
    serialized.push({
      url: image.url.trim(),
      originalUrl: image.originalUrl?.trim() || undefined,
      backgroundRemoved: image.backgroundRemoved ?? false,
      alt: image.alt.trim() || undefined,
    });
    return serialized;
  }, []);
}

export const productImageSchema = z.object({
  url: z.string().url().max(1000),
  originalUrl: z.string().url().max(1000).optional().nullable(),
  backgroundRemoved: z.boolean().optional(),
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

