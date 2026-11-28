import { z } from "zod";

export const heroImageUrlSchema = z.string().trim().max(2_048).refine((value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}, "Enter a valid HTTPS image URL.");

const OPTIMIZED_HERO_IMAGE_HOSTS = new Set([
  "images.unsplash.com",
  "i.pinimg.com",
]);

export function shouldOptimizeHeroImage(src: string): boolean {
  if (src.startsWith("/") && !src.startsWith("//")) return true;
  try {
    const { hostname, protocol } = new URL(src);
    if (protocol !== "https:") return false;
    return OPTIMIZED_HERO_IMAGE_HOSTS.has(hostname)
      || hostname.endsWith(".public.blob.vercel-storage.com")
      || hostname.endsWith(".cdninstagram.com");
  } catch {
    return false;
  }
}

const optionalImageUrl = heroImageUrlSchema
  .or(z.literal(""))
  .optional()
  .transform((value) => value || null);

const optionalHref = z.string().max(2_048).optional().transform((value) => value?.trim() || null);

export const heroBannerSchema = z.object({
  title: z.string().trim().min(2).max(120),
  subtitle: z.string().trim().max(240).optional().transform((value) => value || null),
  imageUrl: heroImageUrlSchema,
  mobileImageUrl: optionalImageUrl,
  link: optionalHref,
  ctaText: z.string().trim().min(1).max(40).default("Shop Now"),
  secondaryLink: optionalHref,
  secondaryCtaText: z.string().trim().max(40).optional().transform((value) => value || null),
  position: z.literal("hero").default("hero"),
  sortOrder: z.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

export const heroSlideshowTimingSchema = z.object({
  hero_autoplay_ms: z.number().int().min(2_500).max(30_000),
  announcement_autoplay_ms: z.number().int().min(2_500).max(30_000),
}).strict();

export const heroDisplaySettingSchema = z.object({
  heroEnabled: z.boolean(),
}).strict();

export function heroDisplayEnabled(value: string | undefined): boolean {
  return value == null || value === "" ? true : value === "true" || value === "1";
}

export function heroDisplaySettingValue(enabled: boolean): "true" | "false" {
  return enabled ? "true" : "false";
}

export function replaceHeroBannerById<T extends { id: string }>(
  banners: readonly T[],
  id: string,
  replacement: T,
): T[] {
  return banners.map((banner) => banner.id === id ? replacement : banner);
}
