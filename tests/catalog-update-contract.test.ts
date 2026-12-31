import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function source(path: string): Promise<string> {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("admin navigation has responsive dialog behavior and shared full-width shell", async () => {
  const [navigation, shell] = await Promise.all([
    source("src/components/admin/AdminNav.tsx"),
    source("src/components/admin/AdminShell.tsx"),
  ]);
  assert.match(navigation, /Dialog\.Overlay/);
  assert.match(navigation, /Dialog\.Content/);
  assert.match(navigation, /aria-label="Open admin navigation"/);
  assert.match(navigation, /h-11 w-11/);
  assert.match(navigation, /onNavigate=\{\(\) => setMobileOpen\(false\)\}/);
  const mobileHeader = navigation.slice(navigation.indexOf("<header"));
  assert.ok(mobileHeader.indexOf("Dialog.Trigger") < mobileHeader.indexOf("lampsi-logo.png"), "mobile menu trigger must precede the mobile logo");
  assert.match(shell, /w-0 min-w-0 max-w-full flex-1/);
  assert.match(shell, /pt-20/);
});

test("desktop and mobile store navigation share the canonical taxonomy and mobile parents are accordions", async () => {
  const [header, layout, taxonomy] = await Promise.all([
    source("src/components/layout/Header.tsx"),
    source("src/app/(store)/layout.tsx"),
    source("src/lib/storefrontNavigation.ts"),
  ]);
  assert.doesNotMatch(header, /NAV_CATEGORIES/);
  assert.match(header, /categories: StorefrontNavigationItem\[\]/);
  assert.match(header, /cat\.children\.map/);
  assert.match(header, /Shop All \{cat\.name\}/);
  assert.match(header, /aria-expanded=\{expandedCategoryId === cat\.id\}/);
  assert.match(header, /cat\.highlighted/);
  assert.doesNotMatch(header, /cat\.slug === "sale"/, "accent treatment must be configurable rather than tied to SALE");
  assert.match(layout, /getStorefrontNavigation\(\)/);
  assert.match(taxonomy, /STOREFRONT_NAVIGATION/);
  assert.match(taxonomy, /name: "Curve\+"/);
  assert.match(taxonomy, /name: "Party Wear"/);
  assert.doesNotMatch(header, /push\(.*sale/is);
});

test("store navigation repair is authenticated, explicit, and create-only", async () => {
  const [route, page] = await Promise.all([
    source("src/app/api/admin/categories/storefront-navigation/route.ts"),
    source("src/app/admin/categories/page.tsx"),
  ]);
  assert.match(route, /export async function POST/);
  assert.match(route, /getAdminSession\(\)/);
  assert.match(route, /tx\.category\.create/);
  assert.doesNotMatch(route, /\.update\(|\.delete\(/);
  assert.match(page, /Create\/Repair Store Navigation Categories/);
});

test("product images keep local previews and explicit upload states", async () => {
  const [manager, form] = await Promise.all([
    source("src/components/admin/ProductImageManager.tsx"),
    source("src/components/admin/ProductForm.tsx"),
  ]);
  assert.match(manager, /URL\.createObjectURL\(file\)/);
  assert.match(manager, /URL\.revokeObjectURL\(url\)/);
  for (const status of ["pending", "uploading", "uploaded", "failed"]) {
    assert.match(manager, new RegExp(`"${status}"`));
  }
  assert.match(manager, /> Retry</);
  assert.match(manager, /MAX_PRODUCT_IMAGES - imageCount/);
  assert.match(manager, /files\.slice\(0, available\)/);
  assert.match(form, /hasUnresolvedProductImages\(form\.images\)/);
  assert.match(form, /serializeProductImages\(form\.images\)/);
});

test("mobile category management exposes the required card details and actions", async () => {
  const page = await source("src/app/admin/categories/page.tsx");
  assert.match(page, /md:hidden/);
  assert.match(page, /Category management cards/);
  assert.match(page, />Parent</);
  assert.match(page, />Products</);
  assert.match(page, /toggleActive\(cat\)/);
  assert.match(page, /toggleHomepage\(cat\)/);
  assert.match(page, /openEdit\(cat\)/);
  assert.match(page, /handleDelete\(cat\)/);
  assert.match(page, /hidden[^\"]*md:block/);
});

test("category page forwards legacy subcategory URLs and resets stale results", async () => {
  const [page, listing] = await Promise.all([
    source("src/app/(store)/category/[slug]/page.tsx"),
    source("src/components/products/CatalogListing.tsx"),
  ]);
  assert.match(page, /searchParams\.get\("sub"\)/);
  assert.match(page, /subcategory \? \{ sub: subcategory \}/);
  assert.match(page, /\[slug, subcategory\]/);
  assert.match(page, /category\?\.selected/);
  assert.match(listing, /catalogRequestParams\(Object\.fromEntries\(JSON\.parse\(baseParamsKey\)/);
});

test("all product write paths share the 30-image validation and CSV supports every image", async () => {
  const [create, update, importer, exporter] = await Promise.all([
    source("src/app/api/admin/products/route.ts"),
    source("src/app/api/admin/products/[id]/route.ts"),
    source("src/app/api/admin/import/products/route.ts"),
    source("src/app/api/admin/export/products/route.ts"),
  ]);
  assert.match(create, /images: productImagesSchema\.optional\(\)/);
  assert.match(update, /images: productImagesSchema\.optional\(\)/);
  assert.match(importer, /length: MAX_PRODUCT_IMAGES/);
  assert.match(importer, /col\(row, "category_slug"\)/);
  assert.match(exporter, /take: MAX_PRODUCT_IMAGES/);
  assert.match(exporter, /length: MAX_PRODUCT_IMAGES/);
  assert.match(exporter, /"Category Slug"/);
  assert.match(exporter, /p\.category\.slug/);
});

test("admin sessions remain independent signed browser cookies rather than a global session", async () => {
  const [auth, register, logout] = await Promise.all([
    source("src/lib/auth.ts"),
    source("src/app/api/admin/register/route.ts"),
    source("src/app/api/admin/logout/route.ts"),
  ]);
  assert.match(auth, /ADMIN_SESSION_COOKIE = "lampsi_admin_session"/);
  assert.match(auth, /sub: userId/);
  assert.match(auth, /createToken\(userId, "admin",/);
  assert.match(auth, /where: \{ id: userId, role: "ADMIN" \}/);
  assert.match(register, /if \(isFirstAdmin\) await setAdminSession\(admin\.id\)/);
  assert.match(logout, /clearAdminSession\(\)/);
  assert.doesNotMatch(auth, /currentAdmin|globalSession|activeSessionId/);
});
