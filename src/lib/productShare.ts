export function canonicalProductUrl(origin: string, slug: string): string {
  return new URL(`/product/${encodeURIComponent(slug)}`, origin).toString();
}

export interface NativeProductShareData {
  title: string;
  text: string;
  url: string;
}

type ShareNavigator = {
  share?: (data: NativeProductShareData) => Promise<void>;
};

export type NativeProductShareResult = "shared" | "cancelled" | "unsupported" | "failed";

export function buildNativeProductShareData(url: string, title: string): NativeProductShareData {
  return { title, text: `${title} — LAMPSI`, url };
}

export function isShareCancellation(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "name" in error && error.name === "AbortError");
}

export async function attemptNativeProductShare(
  target: ShareNavigator,
  url: string,
  title: string,
): Promise<NativeProductShareResult> {
  if (typeof target.share !== "function") return "unsupported";
  try {
    await target.share(buildNativeProductShareData(url, title));
    return "shared";
  } catch (error) {
    return isShareCancellation(error) ? "cancelled" : "failed";
  }
}

export function productShareLinks(url: string, title: string) {
  const encodedUrl = encodeURIComponent(url);
  const encodedText = encodeURIComponent(`${title} — LAMPSI`);
  return {
    whatsapp: `https://wa.me/?text=${encodedText}%20${encodedUrl}`,
    email: `mailto:?subject=${encodedText}&body=${encodedText}%0A%0A${encodedUrl}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    x: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
  };
}
