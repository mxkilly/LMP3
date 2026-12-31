import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { cartDisplaySubtotal, freeDeliveryProgress } from "../src/lib/cartPresentation.ts";
import { catalogRequestParams } from "../src/lib/catalogQuery.ts";
import { nextGalleryIndex } from "../src/lib/productGallery.ts";
import { canonicalProductUrl, productShareLinks } from "../src/lib/productShare.ts";
import { canQuickAddSizeDirectly, findExactVariant, resolveDirectQuickAddVariant, uniqueVariantValues } from "../src/lib/productVariants.ts";

const variants = [
  { id: "red-s", size: "S", color: "Red", stock: 1 },
  { id: "blue-s", size: "S", color: "Blue", stock: 2 },
  { id: "red-m", size: "M", color: "Red", stock: 0 },
];

async function source(path: string) {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("quick add resolves only exact, in-stock variants", () => {
  assert.equal(findExactVariant(variants, { size: "S", color: "Red" })?.id, "red-s");
  assert.equal(findExactVariant(variants, { size: "M", color: "Blue" }), undefined);
  assert.equal(canQuickAddSizeDirectly(variants, "S"), undefined, "ambiguous colors must not be guessed");
  assert.equal(canQuickAddSizeDirectly(variants, "M"), undefined, "out-of-stock size must not be added");
  assert.equal(resolveDirectQuickAddVariant([{ id: "only", stock: 1 }])?.id, "only");
});

test("comma-joined sizes become individually selectable options", () => {
  // The real catalog row behind "Classy denim dress" stores every size in one
  // variant. Before this the PDP offered a single button reading
  // "S, M, L, XL, 2XL, 3XL", so no size could actually be chosen.
  const listed = [{ id: "dress", size: "S, M, L, XL, 2XL, 3XL", color: null, stock: 20 }];

  const options = uniqueVariantValues(listed as never, "size");
  assert.deepEqual(options.map((option) => option.value), ["S", "M", "L", "XL", "2XL", "3XL"]);
  assert.equal(options.every((option) => option.available), true);

  // Selecting any one of them must resolve to the variant that carries it.
  for (const size of ["S", "M", "XL", "3XL"]) {
    assert.equal(findExactVariant(listed as never, { size })?.id, "dress", `size ${size}`);
  }
  assert.equal(findExactVariant(listed as never, { size: "XXL" }), undefined);

  // An exact row must still win over a listed one, so overlapping data can
  // never silently resolve to the wrong variant.
  const mixed = [
    { id: "listed", size: "S, M, L", color: null, stock: 20 },
    { id: "exact", size: "M", color: null, stock: 3 },
  ];
  assert.equal(findExactVariant(mixed as never, { size: "M" })?.id, "exact");
  assert.equal(findExactVariant(mixed as never, { size: "L" })?.id, "listed");

  // Quick add must not skip the choice just because one variant carries them.
  assert.equal(resolveDirectQuickAddVariant(listed as never), undefined);
  assert.equal(canQuickAddSizeDirectly(listed as never, "M")?.id, "dress");
});

test("colour values are never split into a list", () => {
  const colours = [{ id: "one", size: "S", color: "Red, Blue", stock: 1 }];
  assert.deepEqual(uniqueVariantValues(colours as never, "color").map((c) => c.value), ["Red, Blue"]);
});

test("cart presentation calculates subtotal and configured delivery progress", () => {
  assert.equal(cartDisplaySubtotal([{ unitPrice: 89.95, quantity: 2 }, { unitPrice: 20, quantity: 1 }]), 199.9);
  const progress = freeDeliveryProgress(200, 300);
  assert.equal(progress?.remaining, 100);
  assert.equal(Math.round(progress?.percent ?? 0), 67);
  assert.equal(progress?.unlocked, false);
  assert.equal(freeDeliveryProgress(200, 0), null);
  assert.equal(freeDeliveryProgress(320, 300)?.unlocked, true);
});

test("checkout waits for saved cart hydration before redirecting an empty bag", async () => {
  const checkout = await source("src/app/(store)/checkout/page.tsx");
  assert.match(checkout, /const \{ items, hydrated, clearCart \} = useCart\(\)/);
  assert.match(checkout, /useEffect\(\(\) => \{\s*if \(!hydrated\) return;\s*if \(items\.length === 0\) \{\s*router\.replace\("\/cart"\)/);
  assert.match(checkout, /\}, \[hydrated, items, router\]\)/);
  assert.match(checkout, /Right: summary[\s\S]*<div className="min-w-0">/);
});

test("gallery navigation wraps safely with thirty images", () => {
  assert.equal(nextGalleryIndex(29, 30, 1), 0);
  assert.equal(nextGalleryIndex(0, 30, -1), 29);
  assert.equal(nextGalleryIndex(0, 1, 1), 0);
});

test("share links use the canonical product URL without SDKs", () => {
  const url = canonicalProductUrl("https://lampsi.example", "silk dress");
  const links = productShareLinks(url, "Silk Dress");
  assert.equal(url, "https://lampsi.example/product/silk%20dress");
  assert.match(links.whatsapp, /^https:\/\/wa\.me\/\?text=/);
  assert.match(links.facebook, /^https:\/\/www\.facebook\.com\/sharer/);
  assert.match(links.x, /^https:\/\/twitter\.com\/intent\/tweet/);
  assert.equal("snapchat" in links, false);
});

test("shop edit links request their matching catalog filters", async () => {
  const [home, shortcuts, shop, listing] = await Promise.all([
    source("src/app/(store)/page.tsx"),
    source("src/components/home/ShopShortcuts.tsx"),
    source("src/app/(store)/shop/page.tsx"),
    source("src/components/products/CatalogListing.tsx"),
  ]);
  for (const [query, key] of [
    ["isNew=true", "isNew"], ["isTrending=true", "isTrending"],
    ["isFeatured=true", "isFeatured"], ["sale=true", "sale"],
  ]) {
    assert.ok(home.includes(`/shop?${query}`) || shortcuts.includes(`/shop?${query}`));
    assert.ok(shop.includes(`/shop?${query}`), `Shop edit ${query} is reachable`);
    assert.ok(listing.includes(`searchParams.get("${key}")`), `Catalog reads ${key}`);
  }
  assert.match(listing, /catalogRequestParams\(/);

  const params = catalogRequestParams({}, {
    sort: "newest", show: 24, page: 2, category: "dresses", size: "M",
    minPrice: "50", maxPrice: "100", isNew: true, isTrending: true,
    isFeatured: true, sale: true,
  });
  assert.deepEqual(Object.fromEntries(params), {
    sort: "newest", limit: "24", page: "2", category: "dresses", minPrice: "50",
    maxPrice: "100", size: "M", isNew: "true", isTrending: "true",
    isFeatured: "true", sale: "true",
  });
  assert.equal(catalogRequestParams({ category: "women" }, {
    sort: "newest", show: 20, page: 1, category: "",
  }).get("category"), "women", "category pages retain their fixed catalog scope");
});

test("sticky product action sits above mobile navigation at matching breakpoints", async () => {
  const [product, nav] = await Promise.all([
    source("src/app/(store)/product/[slug]/page.tsx"),
    source("src/components/layout/MobileNav.tsx"),
  ]);
  assert.match(nav, /fixed bottom-0[^"]*lg:hidden/);
  assert.match(product, /fixed inset-x-0 bottom-\[calc\(3\.5rem\+env\(safe-area-inset-bottom\)\)\][^"]*lg:hidden/);
  assert.match(product, /stickyVisible && canAddToCart/);
});

test("storefront UX contracts keep one drawer, branded neutral skeletons, and reduced motion", async () => {
  const [layout, skeleton, styles, card, share] = await Promise.all([
    source("src/app/(store)/layout.tsx"), source("src/components/ui/Skeleton.tsx"),
    source("src/app/globals.css"), source("src/components/products/ProductCard.tsx"),
    source("src/components/products/ProductShare.tsx"),
  ]);
  assert.equal((layout.match(/<CartNotificationGlobal/g) ?? []).length, 1);
  // Neutral placeholder tone now lives in .lampsi-skeleton (warm #f2f1ef)
  // rather than a cold Tailwind bg-neutral-100.
  assert.match(skeleton, /lampsi-skeleton/);
  assert.match(skeleton, /data-brand-watermark="LAMPSI"/);
  assert.doesNotMatch(skeleton, /FASHION NOVA/i);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.match(styles, /\.lampsi-skeleton\s*\{[^}]*background-color/s);
  assert.doesNotMatch(card, /setInterval/);
  assert.match(card, /alternateImage/);
  assert.match(card, /disabled=\{unavailable/);
  assert.match(share, /navigator\.clipboard\.writeText/);
});

test("storefront layout renders content, benefits strip, then footer exactly once", async () => {
  const [layout, homePage, adminLayout] = await Promise.all([
    source("src/app/(store)/layout.tsx"),
    source("src/app/(store)/page.tsx"),
    source("src/app/admin/layout.tsx"),
  ]);

  const contentIndex = layout.indexOf("{children}");
  const benefitsIndex = layout.indexOf("<TrustBadges />");
  const footerIndex = layout.indexOf("<Footer />");

  assert.ok(contentIndex >= 0, "storefront layout must render page content");
  assert.ok(benefitsIndex > contentIndex, "benefits strip must render after page content");
  assert.ok(footerIndex > benefitsIndex, "footer must render immediately after the benefits strip");
  assert.match(layout, /<TrustBadges\s*\/>\s*<Footer\s*\/>/);
  assert.equal((layout.match(/<TrustBadges \/>/g) ?? []).length, 1);
  assert.doesNotMatch(homePage, /TrustBadges/);
  assert.doesNotMatch(adminLayout, /TrustBadges/);
});

test("recommendations exclude the current product and inactive products", async () => {
  const route = await source("src/app/api/products/[productId]/route.ts");
  assert.match(route, /isActive:\s*true/);
  assert.match(route, /id:\s*\{\s*notIn:\s*\[product\.id/);
  assert.match(route, /product\.category\.parentId/);
});
