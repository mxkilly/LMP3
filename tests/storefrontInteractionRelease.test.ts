import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function source(path: string) {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("cart preview never reports empty before local cart hydration", async () => {
  const previewModule = await import("../src/lib/storefrontPreview.ts").catch(() => null);
  assert.ok(previewModule, "storefront preview state helper must exist");

  assert.equal(previewModule.cartPreviewState(false, []), "loading");
  assert.equal(previewModule.cartPreviewState(true, []), "empty");
  assert.equal(previewModule.cartPreviewState(true, [{ quantity: 1 }]), "items");
});

test("account preview derives a safe customer greeting", async () => {
  const previewModule = await import("../src/lib/storefrontPreview.ts").catch(() => null);
  assert.ok(previewModule, "storefront preview state helper must exist");

  assert.equal(previewModule.customerFirstName({ name: "  Ama Mensah  " }), "Ama");
  assert.equal(previewModule.customerFirstName({ name: "", email: "ama@example.com" }), "ama");
  assert.equal(previewModule.customerFirstName(null), "");
});

test("desktop header previews use real state and accessible dismissal paths", async () => {
  const [header, cartContext] = await Promise.all([
    source("src/components/layout/Header.tsx"),
    source("src/context/CartContext.tsx"),
  ]);

  assert.match(header, /Your bag is empty\./);
  assert.match(header, /Have an account\? Sign in to view your bag/);
  assert.match(header, /href="\/shop"/);
  assert.match(header, /href="\/auth\/login"/);
  assert.match(header, /fetch\("\/api\/auth\/me"/);
  assert.match(header, /onPointerEnter/);
  assert.match(header, /onFocusCapture/);
  assert.match(header, /event\.key === "Escape"/);
  assert.match(header, /aria-expanded=/);
  assert.match(cartContext, /hydrated:\s*boolean/);
  assert.match(cartContext, /if \(!hydrated\) return/);
});

test("mobile product cards use an accessible circular bag control without changing desktop quick add", async () => {
  const card = await source("src/components/products/ProductCard.tsx");

  assert.match(card, /aria-label=\{`Add \$\{product\.name\} to bag`\}/);
  assert.match(card, /h-11 w-11/);
  assert.match(card, /quick-add-touch[^\n]*bg-transparent/);
  assert.match(card, /h-9 w-9[^\n]*rounded-full[^\n]*bg-white/);
  assert.match(card, /resolveDirectQuickAddVariant\(product\.variants\)/);
  assert.match(card, /directVariant\s*\?/);
  assert.match(card, /quick-add-desktop/);
  assert.doesNotMatch(card, />\s*\{hasStock \? "Quick Add"/);
});

test("Back to Top respects reduced motion and is storefront-only", async () => {
  const behaviorModule = await import("../src/lib/backToTop.ts").catch(() => null);
  assert.ok(behaviorModule, "Back to Top behavior helper must exist");
  assert.equal(behaviorModule.backToTopScrollBehavior(false), "smooth");
  assert.equal(behaviorModule.backToTopScrollBehavior(true), "auto");

  const [component, storeLayout, adminLayout] = await Promise.all([
    source("src/components/layout/BackToTop.tsx"),
    source("src/app/(store)/layout.tsx"),
    source("src/app/admin/layout.tsx"),
  ]);
  assert.match(component, /aria-label="Back to top"/);
  assert.match(component, /prefers-reduced-motion/);
  assert.match(storeLayout, /<BackToTop\s*\/>/);
  assert.doesNotMatch(adminLayout, /BackToTop/);
});

test("Back to Top yields while floating support controls are expanded", async () => {
  const [component, storeLayout, supportWidget, aiAssistant] = await Promise.all([
    source("src/components/layout/BackToTop.tsx"),
    source("src/app/(store)/layout.tsx"),
    source("src/components/layout/SupportWidget.tsx"),
    source("src/components/ai/AiAssistant.tsx"),
  ]);

  assert.match(component, /peer-data-\[floating-control-open=true\]:hidden/);
  assert.match(supportWidget, /data-floating-control-open=\{open\}/);
  assert.match(aiAssistant, /data-floating-control-open=\{open\}/);
  assert.ok(
    storeLayout.indexOf("<SupportWidget") < storeLayout.indexOf("<BackToTop"),
    "support state peer must render before Back to Top"
  );
  assert.ok(
    storeLayout.indexOf("<AiAssistant") < storeLayout.indexOf("<BackToTop"),
    "AI state peer must render before Back to Top"
  );
});

test("footer copyright prefers the configured legal identity", async () => {
  const footer = await source("src/components/layout/Footer.tsx");
  assert.match(footer, /settings\.legal_business_name\s*\|\|\s*settings\.site_name/);
  assert.match(footer, /flex-col[^\n]*sm:flex-row/);
  assert.doesNotMatch(footer, /hidden[^\n]*All Rights Reserved/);
  assert.match(footer, /© \{new Date\(\)\.getFullYear\(\)\}/);
  assert.match(footer, /All Rights Reserved\./);
});
