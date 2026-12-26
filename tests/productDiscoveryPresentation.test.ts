import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { headerLogoScale, mergePublicSettings } from "../src/lib/publicSettings.ts";
import * as heroBanners from "../src/lib/heroBanners.ts";

async function source(path: string) {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("storefront Hero defaults on and an explicit false hides it", () => {
  const settings = mergePublicSettings();
  assert.equal(settings.storefront_hero_enabled, "true");
  assert.equal(heroBanners.heroDisplayEnabled(undefined), true);
  assert.equal(heroBanners.heroDisplayEnabled("true"), true);
  assert.equal(heroBanners.heroDisplayEnabled("false"), false);
  assert.equal(heroBanners.heroDisplaySettingValue(true), "true");
  assert.equal(heroBanners.heroDisplaySettingValue(false), "false");
});

test("Hero visibility persistence is separate from Banner records", async () => {
  const [route, page, home] = await Promise.all([
    source("src/app/api/admin/banners/route.ts"),
    source("src/app/admin/banners/page.tsx"),
    source("src/app/(store)/page.tsx"),
  ]);
  const putHandler = route.slice(route.indexOf("export async function PUT"), route.indexOf("export async function DELETE"));
  assert.match(putHandler, /storefront_hero_enabled/);
  assert.doesNotMatch(putHandler, /prisma\.banner\.(?:delete|update|create)/);
  assert.match(page, /Show storefront hero banners/);
  assert.match(home, /heroDisplayEnabled\(settings\.storefront_hero_enabled\)/);
  assert.match(home, /showHero\s*&&\s*<HeroBanner/);
});

test("storefront logo scale is admin-controlled and bounded without increasing header height", async () => {
  const header = await source("src/components/layout/Header.tsx");
  assert.equal(mergePublicSettings().header_logo_scale, "115");
  assert.equal(headerLogoScale(undefined), 1.15);
  assert.equal(headerLogoScale("80"), 0.8);
  assert.equal(headerLogoScale("140"), 1.4);
  assert.equal(headerLogoScale("500"), 1.4);
  assert.equal(headerLogoScale("invalid"), 1.15);
  assert.match(header, /className="flex h-16 items-center/);
  assert.match(header, /headerLogoScale\(settings\.header_logo_scale\)/);
  assert.match(header, /transform: `scale\(\$\{logoScale\}\)`/);
});

test("product and gallery skeleton media use branded neutral 3:4 placeholders", async () => {
  const [skeletons, productPage] = await Promise.all([
    source("src/components/ui/Skeleton.tsx"),
    source("src/app/(store)/product/[slug]/page.tsx"),
  ]);
  const productCardSkeleton = skeletons.slice(skeletons.indexOf("export function ProductCardSkeleton"));
  const productLoading = productPage.slice(productPage.indexOf("if (loading)"), productPage.indexOf("if (loadError)"));
  assert.match(productCardSkeleton, /aspect-\[3\/4\]/);
  assert.match(productLoading, /aspect-\[3\/4\]/);
  assert.match(productCardSkeleton, /BrandedMediaSkeleton/);
  assert.match(productLoading, /BrandedMediaSkeleton/);
  assert.match(skeletons, /data-brand-watermark="LAMPSI"/);
  // The warm neutral now comes from .lampsi-skeleton rather than a Tailwind
  // grey, so the placeholder sits with brand-cream instead of #f5f5f5.
  assert.match(skeletons, /lampsi-skeleton/);
});

test("skeleton shimmer respects reduced motion", async () => {
  const css = await source("src/app/globals.css");
  const reducedMotion = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reducedMotion, /\.shimmer\s*\{[^}]*animation:\s*none/s);
  // The traveling highlight must stop too, not just the old gradient slide.
  assert.match(reducedMotion, /\.lampsi-skeleton::after\s*\{[^}]*animation:\s*none/s);
});
