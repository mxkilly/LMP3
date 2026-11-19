import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function source(path: string) {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("only intentional Admin authentication pages bypass the protected route gate", async () => {
  const access = await import("../src/lib/adminRouteAccess.ts").catch(() => null);
  assert.ok(access, "Admin route access helper must exist");

  assert.equal(access.isPublicAdminPath("/admin/login"), true);
  assert.equal(access.isPublicAdminPath("/admin/register"), true);
  assert.equal(access.isPublicAdminPath("/admin"), false);
  assert.equal(access.isPublicAdminPath("/admin/dashboard"), false);
  assert.equal(access.isPublicAdminPath("/admin/login/extra"), false);
  assert.equal(
    access.adminLoginRedirect("/admin/orders"),
    "/admin/login?next=%2Fadmin%2Forders"
  );
});

test("Admin layout verifies the server session before rendering protected children", async () => {
  const [layout, loading, proxy] = await Promise.all([
    source("src/app/admin/layout.tsx"),
    source("src/app/admin/loading.tsx"),
    source("src/proxy.ts"),
  ]);

  assert.match(layout, /await requireAdmin\(\)/);
  assert.match(layout, /redirect\(adminLoginRedirect\(requestPath\)\)/);
  assert.match(layout, /isPublicAdminPath\(requestPath\)/);
  assert.doesNotMatch(loading, /AdminShell/);
  assert.match(loading, /Checking administrator access/);
  assert.match(proxy, /Cache-Control/);
  assert.match(proxy, /private, no-store, max-age=0/);
});

test("Admin login and logout use full document navigation to discard stale protected layouts", async () => {
  const [login, register, navigation] = await Promise.all([
    source("src/app/admin/login/page.tsx"),
    source("src/app/admin/register/page.tsx"),
    source("src/components/admin/AdminNav.tsx"),
  ]);

  assert.match(login, /window\.location\.replace\("\/admin\/dashboard"\)/);
  assert.match(register, /window\.location\.replace\("\/admin\/dashboard"\)/);
  assert.match(navigation, /window\.location\.replace\("\/admin\/login"\)/);
  assert.doesNotMatch(navigation, /router\.push\("\/admin\/login"\)/);
});
