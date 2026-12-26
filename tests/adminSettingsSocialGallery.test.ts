import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { authorizeAdminSettingsWrite } from "../src/lib/adminSettingsAccess.ts";

async function source(path: string): Promise<string> {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("settings writes distinguish an authenticated admin from an unauthenticated request", async () => {
  assert.deepEqual(authorizeAdminSettingsWrite(null), {
    ok: false,
    status: 401,
    error: "Unauthorized",
  });
  assert.deepEqual(authorizeAdminSettingsWrite("admin-123"), {
    ok: true,
    adminId: "admin-123",
  });

  const [route, auth] = await Promise.all([
    source("src/app/api/admin/settings/route.ts"),
    source("src/lib/auth.ts"),
  ]);
  assert.equal((route.match(/requireAdmin\(req\)/g) ?? []).length, 2);
  assert.match(route, /adminId: auth\.userId/);
  assert.match(route, /if \(!result\.ok\)/);
  assert.match(auth, /request\?\.cookies \?\? await cookies\(\)/);
  assert.match(auth, /where: \{ id: userId, role: "ADMIN" \}/);
});

test("settings validation returns field-addressable errors and never accepts provider secrets", async () => {
  const [logic, settingsPage] = await Promise.all([
    source("src/lib/adminSettings.ts"),
    source("src/app/admin/settings/page.tsx"),
  ]);
  assert.match(logic, /fieldErrors/);
  assert.match(logic, /Please correct the highlighted settings/);
  assert.doesNotMatch(logic, /INSTAGRAM_GALLERY_ACCESS_TOKEN["']?\s*:/);
  assert.doesNotMatch(logic, /PINTEREST_GALLERY_ACCESS_TOKEN["']?\s*:/);
  assert.match(settingsPage, /elements\.namedItem\(firstKey\)/);
  assert.match(settingsPage, /aria-invalid/);
  assert.match(settingsPage, /SettingsFieldError/);
});

test("header logo scale is editable only within the supported range", async () => {
  const [settingsLogic, settingsPage] = await Promise.all([
    source("src/lib/adminSettings.ts"),
    source("src/app/admin/settings/page.tsx"),
  ]);

  assert.match(settingsLogic, /key === "header_logo_scale"/);
  assert.match(settingsLogic, /parsed < 80 \|\| parsed > 140/);
  assert.match(settingsLogic, /Enter a whole number from 80 to 140\./);
  assert.match(settingsPage, /Header logo scale/);
  assert.match(settingsPage, /min="80"/);
  assert.match(settingsPage, /max="140"/);
});

test("social gallery uses official API boundaries and contains no sample fallback", async () => {
  const [server, parser, component, home, publicSettings] = await Promise.all([
    source("src/lib/socialGallery.server.ts"),
    source("src/lib/socialGallery.ts"),
    source("src/components/home/SocialGallery.tsx"),
    source("src/app/(store)/page.tsx"),
    source("src/lib/publicSettings.ts"),
  ]);
  assert.match(server, /https:\/\/graph\.instagram\.com\/\$\{apiVersion\}\/\$\{encodeURIComponent\(userId\)\}\/media/);
  assert.match(server, /https:\/\/api\.pinterest\.com\/v5\/boards/);
  assert.match(server, /Authorization: `Bearer \$\{token\}`/);
  assert.match(parser, /cdninstagram\.com/);
  assert.match(parser, /pinimg\.com/);
  assert.match(component, /if \(!status\.ready \|\| items\.length === 0\) return null/);
  assert.doesNotMatch(component, /unsplash|sample|placeholder/i);
  assert.match(home, /<SocialGallery \/>/);
  assert.match(publicSettings, /social_gallery_enabled: "false"/);
});

test("Admin feedback is shared, bounded, dismissible, and used by required mutation flows", async () => {
  const [provider, layout, settings, products, categories, navigation] = await Promise.all([
    source("src/components/admin/AdminNotifications.tsx"),
    source("src/app/admin/layout.tsx"),
    source("src/app/admin/settings/page.tsx"),
    source("src/components/admin/ProductForm.tsx"),
    source("src/app/admin/categories/page.tsx"),
    source("src/components/admin/StoreNavigationManager.tsx"),
  ]);
  for (const type of ["success", "error", "warning", "info"]) assert.match(provider, new RegExp(type));
  assert.match(provider, /MAX_NOTIFICATIONS = 3/);
  assert.match(provider, /Dismiss notification/);
  assert.match(provider, /window\.setTimeout/);
  assert.match(layout, /AdminNotificationsProvider/);
  for (const consumer of [settings, products, categories, navigation]) {
    assert.match(consumer, /useAdminNotifications/);
  }
});

test("Quick Add colors are compact accessible swatches and exact variant matching remains intact", async () => {
  const card = await source("src/components/products/ProductCard.tsx");
  assert.match(card, /aria-label=\{`Choose \$\{color\.value\}`\}/);
  assert.match(card, /aria-pressed=\{selected\}/);
  assert.match(card, /h-10 w-10/);
  assert.match(card, /ring-2 ring-brand-pink ring-offset-1/);
  assert.match(card, /findExactVariant\(product\.variants, \{ size, color: selectedColor \}\)/);
  assert.doesNotMatch(card, /\{color\.value\}\s*<\/button>/);
});
