export const DEFAULT_PRODUCT_VISUAL_MODEL = "gpt-image-2.5-sunburst";
export const PRODUCT_VISUALIZATION_PENDING_RETRY_MS = 2 * 60 * 1000;

export type ProductVisualizationPresentation = "FEMALE" | "MALE";

export function visualizationFeatureStatus(
  setting: string | undefined,
  providers: { openAi: boolean; blob: boolean },
): { enabled: boolean; available: boolean } {
  const enabled = setting === "true";
  return { enabled, available: enabled && providers.openAi && providers.blob };
}

export function visualizationPresentations(categoryPath: string[], tags: string): ProductVisualizationPresentation[] {
  const metadata = `${categoryPath.join(" ")} ${tags}`.toLowerCase();
  if (/\b(?:kids?|children|child|girls?|boys?|baby|babies)\b/.test(metadata)) return [];
  if (/\bunisex\b/.test(metadata)) return ["FEMALE", "MALE"];
  const female = /\b(?:women|woman|female|ladies|lady)\b/.test(metadata);
  const male = /\b(?:men|man|male|gentlemen|gentleman)\b/.test(metadata);
  if (female && !male) return ["FEMALE"];
  if (male && !female) return ["MALE"];
  return ["FEMALE", "MALE"];
}

function fnv1a(value: string, seed: number): string {
  let hash = seed >>> 0;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

function stableVersion(value: string): string {
  return [0x811c9dc5, 0x9e3779b9, 0x85ebca6b, 0xc2b2ae35].map((seed) => fnv1a(value, seed)).join("");
}

export function productVisualizationSourceVersion(image: {
  id: string;
  url: string;
  originalUrl?: string | null;
  backgroundRemoved?: boolean;
}): string {
  return stableVersion(JSON.stringify([image.id, image.url, image.originalUrl ?? "", Boolean(image.backgroundRemoved)]));
}

export function productVisualizationCacheIdentity(input: {
  productId: string;
  sourceImageId: string;
  sourceVersion: string;
  presentation: ProductVisualizationPresentation;
  model: string;
}): string {
  return stableVersion(JSON.stringify([input.productId, input.sourceImageId, input.sourceVersion, input.presentation, input.model]));
}

export function visualizationRetryable(status: string, updatedAt: Date, now = new Date()): boolean {
  if (status === "FAILED") return true;
  return status === "PENDING" && now.getTime() - updatedAt.getTime() > PRODUCT_VISUALIZATION_PENDING_RETRY_MS;
}
