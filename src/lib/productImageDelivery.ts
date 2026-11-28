export const MAX_DELIVERED_PRODUCT_IMAGE_BYTES = 15 * 1024 * 1024;
export const PRODUCT_IMAGE_FETCH_TIMEOUT_MS = 10_000;

const APPROVED_IMAGE_HOSTS = new Set(["images.unsplash.com"]);

export const DELIVERABLE_PRODUCT_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

function safeOrigin(origin: string): URL | null {
  try {
    const parsed = new URL(origin);
    return parsed.protocol === "https:" || parsed.hostname === "localhost" ? parsed : null;
  } catch {
    return null;
  }
}

export function isApprovedProductImageUrl(source: string, requestOrigin: string): boolean {
  const origin = safeOrigin(requestOrigin);
  if (!origin || !source || source.startsWith("//")) return false;
  if (source.startsWith("/")) return true;

  try {
    const url = new URL(source);
    if (url.protocol !== "https:" || url.username || url.password) return false;
    return url.origin === origin.origin
      || APPROVED_IMAGE_HOSTS.has(url.hostname)
      || url.hostname.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
}

export function resolvedProductImageUrl(source: string, requestOrigin: string): URL | null {
  if (!isApprovedProductImageUrl(source, requestOrigin)) return null;
  try {
    return new URL(source, requestOrigin);
  } catch {
    return null;
  }
}

function extensionForImageType(contentType: string): string {
  const normalized = contentType.split(";")[0].trim().toLowerCase();
  if (normalized === "image/jpeg") return "jpg";
  if (normalized === "image/png") return "png";
  if (normalized === "image/gif") return "gif";
  if (normalized === "image/avif") return "avif";
  return "webp";
}

export function productImageFilename(productName: string, contentType: string, position: number): string {
  const base = productName
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "lampsi-product";
  return `${base}-${Math.max(1, Math.floor(position))}.${extensionForImageType(contentType)}`;
}
