import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  heroBannerSchema,
  heroImageUrlSchema,
  heroSlideshowTimingSchema,
  replaceHeroBannerById,
  shouldOptimizeHeroImage,
} from "../src/lib/heroBanners.ts";
import {
  ADMIN_IMAGE_MIME_TYPES,
  MAX_ADMIN_IMAGE_SIZE_BYTES,
  matchesAdminImageSignature,
  validateAdminImageFile,
} from "../src/lib/adminImageUpload.ts";

async function source(path: string): Promise<string> {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("Hero image URLs preserve HTTPS URL mode and reject unsafe or mixed-content schemes", () => {
  for (const url of ["https://images.example.com/hero.jpg", "https://images.unsplash.com/hero.png"]) {
    assert.equal(heroImageUrlSchema.safeParse(url).success, true);
    assert.equal(heroBannerSchema.safeParse({ title: "Existing slide", imageUrl: url }).success, true);
  }
  for (const url of ["javascript:alert(1)", "data:image/png;base64,AA==", "ftp://example.com/hero.jpg", "http://legacy.example.com/hero.png", "/hero.jpg"]) {
    assert.equal(heroImageUrlSchema.safeParse(url).success, false, `${url} should be rejected`);
  }
});

test("Hero URL mode bypasses Next optimization for otherwise-valid unconfigured hosts", () => {
  assert.equal(shouldOptimizeHeroImage("https://images.unsplash.com/hero.jpg"), true);
  assert.equal(shouldOptimizeHeroImage("https://store.public.blob.vercel-storage.com/hero.jpg"), true);
  assert.equal(shouldOptimizeHeroImage("https://images.example.com/hero.jpg"), false);
  assert.equal(shouldOptimizeHeroImage("http://images.unsplash.com/hero.jpg"), false);
});

test("Hero image validation shares the five supported formats and 4 MiB ceiling", () => {
  assert.deepEqual([...ADMIN_IMAGE_MIME_TYPES], ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);
  assert.equal(MAX_ADMIN_IMAGE_SIZE_BYTES, 4 * 1024 * 1024);
  for (const type of ADMIN_IMAGE_MIME_TYPES) {
    assert.equal(validateAdminImageFile({ type, size: MAX_ADMIN_IMAGE_SIZE_BYTES }), null);
  }
  assert.match(validateAdminImageFile({ type: "image/svg+xml", size: 100 }) || "", /JPG, PNG, WebP, GIF, or AVIF/);
  assert.match(validateAdminImageFile({ type: "image/jpeg", size: 0 }) || "", /between 1 byte and 4 MiB/);
  assert.match(validateAdminImageFile({ type: "image/jpeg", size: MAX_ADMIN_IMAGE_SIZE_BYTES + 1 }) || "", /4 MiB/);
});

test("Hero upload verifies that declared image types match file signatures", () => {
  assert.equal(matchesAdminImageSignature(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]), "image/jpeg"), true);
  assert.equal(matchesAdminImageSignature(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "image/png"), true);
  assert.equal(matchesAdminImageSignature(new TextEncoder().encode("GIF89a"), "image/gif"), true);
  assert.equal(matchesAdminImageSignature(new TextEncoder().encode("RIFF0000WEBP"), "image/webp"), true);
  assert.equal(matchesAdminImageSignature(new TextEncoder().encode("0000ftypavif0000"), "image/avif"), true);
  assert.equal(matchesAdminImageSignature(new TextEncoder().encode("not an image"), "image/jpeg"), false);
});

test("replacing a Hero image changes only the selected slide", () => {
  const first = { id: "first", imageUrl: "https://example.com/first.jpg" };
  const second = { id: "second", imageUrl: "https://example.com/second.jpg" };
  const replacement = { ...second, imageUrl: "https://store.public.blob.vercel-storage.com/second-new.jpg" };
  const result = replaceHeroBannerById([first, second], second.id, replacement);

  assert.equal(result[0], first);
  assert.equal(result[1], replacement);
  assert.equal(result[0].imageUrl, first.imageUrl);
});

test("slideshow timing accepts only the supported 2.5–30 second range", () => {
  assert.equal(heroSlideshowTimingSchema.safeParse({ hero_autoplay_ms: 2_500, announcement_autoplay_ms: 30_000 }).success, true);
  assert.equal(heroSlideshowTimingSchema.safeParse({ hero_autoplay_ms: 2_499, announcement_autoplay_ms: 5_000 }).success, false);
  assert.equal(heroSlideshowTimingSchema.safeParse({ hero_autoplay_ms: 5_000, announcement_autoplay_ms: 30_001 }).success, false);
});

test("Hero Admin exposes independent upload and URL drafts with progress, remove, and retry", async () => {
  const [field, editor, page] = await Promise.all([
    source("src/components/admin/HeroImageSourceField.tsx"),
    source("src/components/admin/HeroSlideEditor.tsx"),
    source("src/app/admin/banners/page.tsx"),
  ]);

  assert.match(field, /> Upload Image/);
  assert.match(field, /> Use Image URL/);
  assert.match(field, /!value \|\| isManagedUpload\(value\) \? "upload" : "url"/);
  assert.match(field, /new XMLHttpRequest\(\)/);
  assert.match(field, /request\.upload\.addEventListener\("progress"/);
  assert.match(field, /onDragOver=/);
  assert.match(field, /onDrop=/);
  assert.match(field, /Hero image uploaded successfully\./);
  assert.match(field, /> Retry/);
  assert.match(field, /Remove uploaded selection/);
  assert.match(field, /onChange\(savedImageUrl\)/, "removing an unsaved upload must restore the persisted image");
  assert.match(field, /aria-invalid=\{Boolean\(error\)\}/);
  assert.match(field, /source === "upload"[\s\S]*localPreview \|\| uploadValue \|\| savedImageUrl[\s\S]*urlValue \|\| savedImageUrl/);
  assert.match(field, /1600×900 minimum/);
  assert.match(field, /1920×1080 ideal/);
  assert.match(editor, /savedImageUrl=\{slide\?\.imageUrl \|\| ""\}/);
  assert.match(page, /banners\.map\(\(item\)/, "each persisted slide must render its own editor");
  assert.match(page, /await load\(false\)/, "announcement refreshes must preserve unsaved Hero editors and uploads");
});

test("Hero saves the uploaded URL by selected Banner id and fixes timing in the Banner API", async () => {
  const [page, route] = await Promise.all([
    source("src/app/admin/banners/page.tsx"),
    source("src/app/api/admin/banners/route.ts"),
  ]);

  assert.match(page, /method: "POST"/);
  assert.match(page, /method: "PATCH"/);
  assert.match(page, /JSON\.stringify\(\{ id, \.\.\.bannerPayload\(draft\) \}\)/);
  assert.match(page, /replaceHeroBannerById\(current, id, data\.banner\)/);
  assert.match(route, /prisma\.banner\.update\(\{ where: \{ id \}, data \}\)/);
  assert.match(route, /export async function PUT/);
  assert.match(route, /key: "hero_autoplay_ms"/);
  assert.match(route, /key: "announcement_autoplay_ms"/);
  assert.match(route, /prisma\.\$transaction/);
});

test("Hero upload stays Admin-authenticated, keeps the Blob secret server-side, and returns safe errors", async () => {
  const [uploadRoute, field, page] = await Promise.all([
    source("src/app/api/admin/upload/route.ts"),
    source("src/components/admin/HeroImageSourceField.tsx"),
    source("src/app/admin/banners/page.tsx"),
  ]);

  assert.match(uploadRoute, /getAdminSession\(\)/);
  assert.match(uploadRoute, /status: 401/);
  assert.ok(uploadRoute.indexOf("getAdminSession()") < uploadRoute.indexOf("req.formData()"), "authentication must happen before reading the file body");
  assert.match(uploadRoute, /validateAdminImageFile\(file\)/);
  assert.match(uploadRoute, /matchesAdminImageSignature\(signature, file\.type\)/);
  assert.match(uploadRoute, /addRandomSuffix: true/);
  assert.match(uploadRoute, /Image upload failed\. Please try again\./);
  assert.doesNotMatch(field + page, /BLOB_READ_WRITE_TOKEN/);
  assert.doesNotMatch(uploadRoute, /Set BLOB_READ_WRITE_TOKEN/);
});

test("the public Hero continues to render each persisted Banner imageUrl", async () => {
  const [hero, publicRoute] = await Promise.all([
    source("src/components/home/HeroBanner.tsx"),
    source("src/app/api/banners/route.ts"),
  ]);
  assert.match(hero, /src:\s*item\.imageUrl/);
  assert.match(hero, /unoptimized:\s*!shouldOptimizeHeroImage\(item\.imageUrl\)/);
  assert.match(hero, /item\.mobileImageUrl/);
  assert.match(hero, /media="\(max-width: 639px\)"/);
  assert.match(hero, /loading:\s*priority \? "eager"[^:]+: "lazy"/);
  assert.doesNotMatch(hero, /renderedSlideIndexes|\(active \+ 1\) % slides\.length/);
  assert.match(publicRoute, /prisma\.banner\.findMany/);
  assert.match(publicRoute, /position: "hero"/);
});
