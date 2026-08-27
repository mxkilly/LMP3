import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { getSiteUrl } from "@/lib/siteUrl";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteUrl();
  const staticPaths = ["", "/shop", "/about", "/contact", "/terms", "/delivery-policy", "/refund-cancellation-policy", "/privacy-policy"];
  const entries: MetadataRoute.Sitemap = staticPaths.map((path) => ({
    url: `${base}${path}`,
    lastModified: new Date(),
    changeFrequency: path === "" || path === "/shop" ? "daily" : "monthly",
    priority: path === "" ? 1 : path === "/shop" ? 0.9 : 0.5,
  }));

  try {
    const [products, categories] = await Promise.all([
      prisma.product.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } }),
      prisma.category.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } }),
    ]);
    entries.push(
      ...categories.map((category) => ({ url: `${base}/category/${category.slug}`, lastModified: category.updatedAt, changeFrequency: "weekly" as const, priority: 0.7 })),
      ...products.map((product) => ({ url: `${base}/product/${product.slug}`, lastModified: product.updatedAt, changeFrequency: "weekly" as const, priority: 0.8 }))
    );
  } catch {
    // Static pages remain discoverable if the database is temporarily unavailable.
  }
  return entries;
}
