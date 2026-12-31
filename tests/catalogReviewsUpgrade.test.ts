import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  parseCatalogDensity,
  parseCatalogPage,
  parseCatalogShow,
  parseCatalogSort,
} from "../src/lib/catalogControls.ts";
import { productGridColumnsForDensity } from "../src/lib/productGridLayout.ts";
import { productSwatchStyle } from "../src/lib/productSwatches.ts";
import { parseReviewFit, parseReviewSort, reviewPercentage } from "../src/lib/reviews.ts";

async function source(path: string) {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("catalog controls validate URL values and density remains responsive", () => {
  assert.equal(parseCatalogSort("featured"), "featured");
  assert.equal(parseCatalogSort("unknown"), "featured");
  assert.equal(parseCatalogShow("120"), 120);
  assert.equal(parseCatalogShow("999"), 24);
  assert.equal(parseCatalogDensity("dense"), "dense");
  assert.equal(parseCatalogDensity("tiny"), "standard");
  assert.equal(parseCatalogPage("-3"), 1);
  assert.equal(productGridColumnsForDensity(40, "larger"), 3);
  assert.equal(productGridColumnsForDensity(40, "standard"), 4);
  assert.equal(productGridColumnsForDensity(40, "dense"), 5);
});

test("shop, category, and search share URL-driven filters, toolbar, and full-width catalog shell", async () => {
  const [listing, toolbar, filters, shop, category, search, api] = await Promise.all([
    source("src/components/products/CatalogListing.tsx"),
    source("src/components/products/CatalogToolbar.tsx"),
    source("src/components/products/CatalogFilters.tsx"),
    source("src/app/(store)/shop/page.tsx"),
    source("src/app/(store)/category/[slug]/page.tsx"),
    source("src/app/(store)/search/page.tsx"),
    source("src/app/api/products/route.ts"),
  ]);
  for (const page of [shop, category, search]) assert.match(page, /<CatalogListing/);
  assert.match(shop, /container-catalog/);
  assert.match(listing, /useSearchParams/);
  assert.match(listing, /minPrice/);
  assert.match(listing, /showCategoryFilter/);
  assert.match(toolbar, /CATALOG_SORT_OPTIONS/);
  assert.match(toolbar, /CATALOG_SHOW_OPTIONS/);
  assert.match(toolbar, /aria-pressed/);
  assert.match(filters, /PRICE_RANGES/);
  assert.match(filters, /SIZES/);
  assert.match(api, /Math\.min\(120/);
  assert.match(api, /sort === "featured"/);
  assert.equal(api.match(/images:\s*\{\s*orderBy:\s*\{\s*position:\s*"asc"\s*\},\s*take:\s*2\s*\}/g)?.length, 2);
});

test("processed images preserve originals at the full provider-supported size and picture swatches fall back to solid color", async () => {
  const [schema, manager, form, createRoute, updateRoute, removeBackgroundRoute, card] = await Promise.all([
    source("prisma/schema.prisma"),
    source("src/components/admin/ProductImageManager.tsx"),
    source("src/components/admin/ProductForm.tsx"),
    source("src/app/api/admin/products/route.ts"),
    source("src/app/api/admin/products/[id]/route.ts"),
    source("src/app/api/admin/image/remove-bg/route.ts"),
    source("src/components/products/ProductCard.tsx"),
  ]);
  assert.match(schema, /originalUrl\s+String\?/);
  assert.match(schema, /swatchImageUrl\s+String\?/);
  assert.match(manager, /Keep processed/);
  assert.match(manager, /Revert to original/);
  assert.match(manager, /Retry removal/);
  assert.match(form, /VariantSwatchField/);
  for (const route of [createRoute, updateRoute]) {
    assert.match(route, /originalUrl/);
    assert.match(route, /swatchImageUrl/);
  }
  assert.match(removeBackgroundRoute, /formData\.append\("size", "50MP"\)/);
  assert.match(removeBackgroundRoute, /formData\.append\("format", "webp"\)/);
  assert.doesNotMatch(removeBackgroundRoute.split("const formData = new FormData()")[1], /sharp|canvas|quality\s*:/i);
  assert.match(removeBackgroundRoute, /BACKGROUND_REMOVAL_PROVIDER \|\| "removebg"/);
  assert.match(removeBackgroundRoute, /https:\/\/fal\.run\/bria\/rmbg-3/);
  assert.match(removeBackgroundRoute, /limitInputPixels: 50_000_000/);
  assert.match(card, /productSwatchStyle/);
  assert.deepEqual(productSwatchStyle({ colorHex: "#112233" }), { backgroundColor: "#112233" });
  assert.match(productSwatchStyle({ colorHex: "#112233", swatchImageUrl: "https://example.com/swatch.webp" }).backgroundImage ?? "", /swatch\.webp/);
});

test("PostgreSQL upgrade migration is additive for historical rows and enforces dispatch/vote lookup keys", async () => {
  const migration = await source("prisma/migrations/20260811000000_catalog_reviews_whatsapp_upgrade/migration.sql");
  assert.match(migration, /ADD COLUMN "originalUrl" TEXT/);
  assert.match(migration, /ADD COLUMN "backgroundRemoved" BOOLEAN NOT NULL DEFAULT false/);
  assert.match(migration, /ADD COLUMN "swatchImageUrl" TEXT/);
  assert.match(migration, /ADD COLUMN "fit" TEXT/);
  assert.match(migration, /ADD COLUMN "helpfulCount" INTEGER NOT NULL DEFAULT 0/);
  assert.match(migration, /ReviewHelpfulVote_reviewId_voterHash_key/);
  assert.match(migration, /WhatsAppDispatch_dedupeKey_key/);
  assert.match(migration, /WhatsAppDispatch_orderId_event_idx/);
  assert.match(migration, /WhatsAppDispatch_status_nextRetryAt_idx/);
  assert.match(migration, /ON DELETE CASCADE ON UPDATE CASCADE/g);
});

test("share and reviews expose canonical, filtered, fit, zero-state, and helpful behavior", async () => {
  const [share, styles, reviews, reviewsRoute, helpfulRoute] = await Promise.all([
    source("src/components/products/ProductShare.tsx"),
    source("src/app/globals.css"),
    source("src/components/products/ProductReviews.tsx"),
    source("src/app/api/reviews/route.ts"),
    source("src/app/api/reviews/[id]/helpful/route.ts"),
  ]);
  assert.equal((share.match(/<Dialog\.Trigger\b/g) ?? []).length, 0);
  assert.equal((share.match(/<Share2 size=\{16\} aria-hidden="true" \/> Share/g) ?? []).length, 1);
  assert.match(share, /attemptNativeProductShare\(navigator, url, title\)/);
  assert.match(share, /result === "unsupported" \|\| result === "failed"/);
  assert.match(share, /<Dialog\.Root modal open=\{open\}/);
  assert.match(share, /<Dialog\.Title[^>]*>Share this style<\/Dialog\.Title>/);
  assert.match(share, /<Dialog\.Close/);
  assert.doesNotMatch(share, /onEscapeKeyDown|onInteractOutside/);
  assert.match(share, /copyLink/);
  assert.match(share, /navigator\.clipboard\.writeText\(url\)/);
  for (const action of ["WhatsApp", "Email", "Facebook", "X", "QR Code", "Copy Link"]) assert.match(share, new RegExp(action));
  assert.doesNotMatch(share, /Snapchat|links\.snapchat/);
  assert.match(styles, /\.share-dialog-overlay\[data-state="open"\]/);
  assert.match(styles, /\.share-dialog-content\[data-state="closed"\]/);
  const reducedMotion = styles.slice(styles.indexOf("@media (prefers-reduced-motion: reduce)"));
  for (const className of ["share-dialog-overlay", "share-dialog-content", "size-finder-overlay", "size-finder-content", "size-finder-step"]) {
    assert.match(reducedMotion, new RegExp(`\\.${className}`));
  }
  assert.match(reducedMotion, /animation: none !important/);
  assert.match(reviews, /No reviews yet/);
  assert.match(reviews, /Load more reviews/);
  assert.match(reviews, /REVIEW_SORT_OPTIONS/);
  assert.match(reviewsRoute, /groupBy/);
  assert.match(reviewsRoute, /helpfulCount/);
  assert.match(helpfulRoute, /ReviewHelpfulVote|reviewHelpfulVote/);
  assert.equal(parseReviewFit("TRUE_TO_SIZE"), "TRUE_TO_SIZE");
  assert.equal(parseReviewFit("FAKE"), null);
  assert.equal(parseReviewSort("highest"), "highest");
  assert.equal(reviewPercentage(3, 4), 75);
  assert.equal(reviewPercentage(0, 0), 0);
});

test("release follow-ups keep WhatsApp operations and Prisma drift out of the current release", async () => {
  const followUps = await source("RELEASE_FOLLOWUPS_2026-08-12.md");
  assert.match(followUps, /Current release:[\s\S]*Preview QA[\s\S]*technical release A:[\s\S]*technical release B:/i);
  assert.match(followUps, /WhatsApp retry\/maintenance worker/);
  assert.match(followUps, /nextRetryAt/);
  assert.match(followUps, /official Meta webhook status updates/);
  assert.match(followUps, /NUMERIC\(12,2\)/);
  assert.match(followUps, /OrderItem_orderId_fkey/);
  assert.match(followUps, /StockNotification_variantId_delivery_idx/);
  assert.match(followUps, /Do not change the current Prisma schema or migrations/i);
});
