import "server-only";

import { put } from "@vercel/blob";
import { getOpenAiClient } from "@/lib/ai/client";
import {
  DEFAULT_PRODUCT_VISUAL_MODEL,
  productVisualizationCacheIdentity,
  type ProductVisualizationPresentation,
} from "@/lib/productVisualization";
import {
  MAX_DELIVERED_PRODUCT_IMAGE_BYTES,
  PRODUCT_IMAGE_FETCH_TIMEOUT_MS,
  resolvedProductImageUrl,
} from "@/lib/productImageDelivery";

export const PRODUCT_VISUALIZATION_PROVIDER_TIMEOUT_MS = 90_000;
const MAX_GENERATED_IMAGE_BYTES = 25 * 1024 * 1024;
const OPENAI_SOURCE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function getProductVisualModel(): string {
  return process.env.OPENAI_PRODUCT_VISUAL_MODEL?.trim() || DEFAULT_PRODUCT_VISUAL_MODEL;
}

export function productVisualizationEnvironmentReady(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim() && process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

export function productVisualizationErrorCode(error: unknown): "TIMEOUT" | "SOURCE_UNAVAILABLE" | "PROVIDER_UNAVAILABLE" | "STORAGE_UNAVAILABLE" {
  if (error instanceof Error && (error.name.includes("Abort") || /timeout/i.test(error.message))) return "TIMEOUT";
  if (error instanceof Error && error.message.startsWith("SOURCE_")) return "SOURCE_UNAVAILABLE";
  if (error instanceof Error && error.message.startsWith("STORAGE_")) return "STORAGE_UNAVAILABLE";
  return "PROVIDER_UNAVAILABLE";
}

async function fetchSourceImage(source: string, requestOrigin: string, imageId: string): Promise<File> {
  const url = resolvedProductImageUrl(source, requestOrigin);
  if (!url) throw new Error("SOURCE_NOT_APPROVED");
  const response = await fetch(url, {
    redirect: "manual",
    signal: AbortSignal.timeout(PRODUCT_IMAGE_FETCH_TIMEOUT_MS),
    headers: { Accept: "image/jpeg,image/png,image/webp" },
  });
  if (!response.ok || response.status >= 300 && response.status < 400) throw new Error("SOURCE_FETCH_FAILED");
  const contentType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
  if (!OPENAI_SOURCE_TYPES.has(contentType)) throw new Error("SOURCE_TYPE_UNSUPPORTED");
  const declaredLength = Number(response.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_DELIVERED_PRODUCT_IMAGE_BYTES) throw new Error("SOURCE_TOO_LARGE");
  const bytes = await response.arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > MAX_DELIVERED_PRODUCT_IMAGE_BYTES) throw new Error("SOURCE_TOO_LARGE");
  const extension = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
  return new File([bytes], `catalog-${imageId}.${extension}`, { type: contentType });
}

export async function generateProductVisualization(input: {
  productId: string;
  productName: string;
  productDescription?: string | null;
  productTags: string;
  sourceImage: { id: string; url: string };
  sourceVersion: string;
  presentation: ProductVisualizationPresentation;
  model: string;
  requestOrigin: string;
  principalHash: string;
}): Promise<string> {
  if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) throw new Error("STORAGE_NOT_CONFIGURED");
  const source = await fetchSourceImage(input.sourceImage.url, input.requestOrigin, input.sourceImage.id);
  const presentation = input.presentation === "FEMALE" ? "adult female" : "adult male";
  const productContext = [input.productName, input.productDescription, input.productTags].filter(Boolean).join(". ").slice(0, 1200);
  const response = await getOpenAiClient().images.edit({
    model: input.model,
    image: source,
    input_fidelity: "high",
    quality: "high",
    size: "1024x1536",
    output_format: "webp",
    n: 1,
    user: input.principalHash.slice(0, 64),
    prompt: `Create a polished full-length ecommerce editorial photograph of a synthetic ${presentation} fashion model wearing the exact catalog garment shown in the reference image. Preserve the garment's color, pattern, silhouette, proportions, closures, trim, texture, and visible construction details as faithfully as possible. Use a simple neutral studio background, realistic lighting, natural pose, and no logos or text. Do not change the garment into another design. Product context: ${productContext}`,
  }, {
    timeout: PRODUCT_VISUALIZATION_PROVIDER_TIMEOUT_MS,
    maxRetries: 0,
  });
  const encoded = response.data?.[0]?.b64_json;
  if (!encoded) throw new Error("PROVIDER_EMPTY_IMAGE");
  const output = Buffer.from(encoded, "base64");
  if (!output.length || output.length > MAX_GENERATED_IMAGE_BYTES) throw new Error("PROVIDER_INVALID_IMAGE");
  const identity = productVisualizationCacheIdentity({
    productId: input.productId,
    sourceImageId: input.sourceImage.id,
    sourceVersion: input.sourceVersion,
    presentation: input.presentation,
    model: input.model,
  });
  const stored = await put(`product-visualizations/${input.productId}/${identity}.webp`, output, {
    access: "public",
    addRandomSuffix: false,
    contentType: "image/webp",
  }).catch(() => {
    throw new Error("STORAGE_UPLOAD_FAILED");
  });
  return stored.url;
}
