import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function source(path: string) {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("native product share receives the canonical URL and handles cancellation silently", async () => {
  const share = await import("../src/lib/productShare.ts");
  const url = share.canonicalProductUrl("https://shop.lampsi.example/some/path", "Pink Dress");
  assert.equal(url, "https://shop.lampsi.example/product/Pink%20Dress");
  assert.deepEqual(share.buildNativeProductShareData(url, "Pink Dress"), {
    title: "Pink Dress",
    text: "Pink Dress — LAMPSI",
    url,
  });

  let received: unknown;
  assert.equal(await share.attemptNativeProductShare({ share: async (data: unknown) => { received = data; } }, url, "Pink Dress"), "shared");
  assert.deepEqual(received, { title: "Pink Dress", text: "Pink Dress — LAMPSI", url });
  assert.equal(await share.attemptNativeProductShare({}, url, "Pink Dress"), "unsupported");
  assert.equal(await share.attemptNativeProductShare({ share: async () => { throw Object.assign(new Error("cancelled"), { name: "AbortError" }); } }, url, "Pink Dress"), "cancelled");
  assert.equal(await share.attemptNativeProductShare({ share: async () => { throw new Error("blocked"); } }, url, "Pink Dress"), "failed");
});

test("fallback destinations are URL-encoded and include email without an external QR service", async () => {
  const share = await import("../src/lib/productShare.ts");
  const url = "https://shop.lampsi.example/product/pink-dress";
  const links = share.productShareLinks(url, "Pink & Gold Dress");
  assert.match(links.whatsapp, /^https:\/\/wa\.me\/\?text=/);
  assert.match(links.email, /^mailto:\?subject=/);
  assert.match(links.facebook, /facebook\.com\/sharer/);
  assert.match(links.x, /twitter\.com\/intent\/tweet/);
  assert.equal("snapchat" in links, false, "Snapchat has no supported web-share endpoint and must not be offered");
  assert.ok(Object.values(links).every((value) => !/qrserver|googleapis|quickchart/i.test(value)));
});

test("verified image delivery accepts only same-origin or approved stored providers", async () => {
  const delivery = await import("../src/lib/productImageDelivery.ts").catch(() => null);
  assert.ok(delivery, "product image delivery policy must exist");
  const origin = "https://shop.lampsi.example";
  assert.equal(delivery.isApprovedProductImageUrl("/products/dress.webp", origin), true);
  assert.equal(delivery.isApprovedProductImageUrl("https://shop.lampsi.example/products/dress.webp", origin), true);
  assert.equal(delivery.isApprovedProductImageUrl("https://store.public.blob.vercel-storage.com/dress.webp", origin), true);
  assert.equal(delivery.isApprovedProductImageUrl("https://images.unsplash.com/dress.jpg", origin), true);
  assert.equal(delivery.isApprovedProductImageUrl("https://attacker.example/internal", origin), false);
  assert.equal(delivery.isApprovedProductImageUrl("http://169.254.169.254/latest/meta-data", origin), false);
  assert.equal(delivery.isApprovedProductImageUrl("//attacker.example/image.jpg", origin), false);
  assert.equal(delivery.isApprovedProductImageUrl("https://shop.lampsi.example@attacker.example/image.jpg", origin), false);
});

test("download filenames are clean, stable, and image typed", async () => {
  const delivery = await import("../src/lib/productImageDelivery.ts").catch(() => null);
  assert.ok(delivery, "product image delivery policy must exist");
  assert.equal(delivery.productImageFilename("  Pink / Gold Dress! ", "image/webp", 2), "pink-gold-dress-2.webp");
  assert.equal(delivery.productImageFilename("Classic Tee", "image/jpeg", 1), "classic-tee-1.jpg");
  assert.equal(delivery.productImageFilename("***", "image/png", 1), "lampsi-product-1.png");
});

test("image route accepts only database-owned product and image identifiers and blocks redirects", async () => {
  const route = await source("src/app/api/products/[productId]/images/[imageId]/route.ts").catch(() => "");
  assert.match(route, /productId/);
  assert.match(route, /imageId/);
  assert.match(route, /product:\s*\{\s*isActive:\s*true/);
  assert.match(route, /isApprovedProductImageUrl/);
  assert.match(route, /redirect:\s*"manual"/);
  assert.match(route, /Content-Disposition/);
  assert.doesNotMatch(route, /searchParams\.get\(["'](?:url|src|image)["']\)/);
});

test("Share and Save Photo controls keep 44px targets and use local QR/native file APIs", async () => {
  const [shareComponent, gallery] = await Promise.all([
    source("src/components/products/ProductShare.tsx"),
    source("src/components/products/ProductGallery.tsx"),
  ]);
  assert.match(shareComponent, /attemptNativeProductShare/);
  assert.match(shareComponent, /whitespace-nowrap/);
  assert.match(shareComponent, /h-11/);
  assert.match(shareComponent, /QRCode\.toDataURL/);
  assert.match(shareComponent, /QR code for/);
  for (const label of ["Copy Link", "QR Code", "WhatsApp", "Email", "Facebook", "X"]) {
    assert.ok(shareComponent.includes(label), `fallback should include ${label}`);
  }
  assert.match(shareComponent, /grid-cols-3/);
  assert.match(gallery, /Save photo/);
  assert.match(gallery, /navigator\.canShare/);
  assert.match(gallery, /files:\s*\[file\]/);
  assert.match(gallery, /URL\.createObjectURL\(blob\)/);
  assert.match(gallery, /URL\.revokeObjectURL/);
  assert.match(gallery, /if \(!response\.ok\)/);
  assert.doesNotMatch(gallery, /downloadVerifiedImage\(endpoint/);
  assert.match(gallery, /h-11/);
});
