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
  assert.match(navigation, /onNavigate=\{\(\) => setMobileOpen\(false\)\}/);
  assert.match(shell, /min-w-0 flex-1/);
  assert.match(shell, /pt-20/);
});

test("store navigation comes from category records and mobile parents are accordions", async () => {
  const header = await source("src/components/layout/Header.tsx");
  assert.doesNotMatch(header, /NAV_CATEGORIES/);
  assert.match(header, /categories: NavigationCategory\[\]/);
  assert.match(header, /cat\.children\.map/);
  assert.match(header, /Shop All \{cat\.name\}/);
  assert.match(header, /aria-expanded=\{expandedCategoryId === cat\.id\}/);
  assert.match(header, /cat\.slug === "sale"/);
});

test("category page forwards legacy subcategory URLs and resets stale results", async () => {
  const page = await source("src/app/(store)/category/[slug]/page.tsx");
  assert.match(page, /searchParams\.get\("sub"\)/);
  assert.match(page, /params\.set\("sub", subcategory\)/);
  assert.match(page, /\[slug, subcategory, sort\]/);
  assert.match(page, /category\?\.selected/);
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
