const base = (process.env.SMOKE_SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/+$/, "");
if (!base || !/^https?:\/\//.test(base)) {
  console.error("Set SMOKE_SITE_URL to the deployed origin before running npm run test:smoke.");
  process.exit(1);
}

const checks = [
  { path: "/", expect: [200] },
  { path: "/shop", expect: [200] },
  { path: "/admin/login", expect: [200] },
  { path: "/auth/login?mode=register", expect: [200] },
  { path: "/api/products?limit=1", expect: [200] },
  { path: "/robots.txt", expect: [200] },
  { path: "/sitemap.xml", expect: [200] },
];

let failed = false;
for (const check of checks) {
  try {
    const response = await fetch(`${base}${check.path}`, { redirect: "follow", headers: { "user-agent": "LMP3-production-smoke-test/1.0" } });
    const ok = check.expect.includes(response.status);
    console.log(`${ok ? "PASS" : "FAIL"} ${response.status} ${check.path}`);
    if (!ok) failed = true;
  } catch (error) {
    failed = true;
    console.error(`FAIL ${check.path}:`, error instanceof Error ? error.message : error);
  }
}
if (failed) process.exit(1);
