import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { inspectAiImage } from "../src/lib/ai/imageInspection.ts";
import { normalizeAiImageBytes } from "../src/lib/ai/imageNormalization.ts";

async function source(path: string): Promise<string> {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("real JPEG, PNG, and WebP uploads pass byte-level inspection", async () => {
  const input = { create: { width: 12, height: 9, channels: 4 as const, background: { r: 180, g: 40, b: 90, alpha: 0.5 } } };
  const [jpeg, png, webp] = await Promise.all([
    sharp(input).jpeg({ quality: 95 }).toBuffer(),
    sharp(input).png().toBuffer(),
    sharp(input).webp({ quality: 95 }).toBuffer(),
  ]);

  assert.equal(inspectAiImage(jpeg, "image/jpeg").ok, true);
  assert.equal(inspectAiImage(png, "image/png").ok, true);
  assert.equal(inspectAiImage(webp, "image/webp").ok, true);
});

test("normalization applies EXIF orientation and strips metadata from WebP output", async () => {
  const orientedJpeg = await sharp({
    create: { width: 2, height: 3, channels: 3, background: { r: 20, g: 80, b: 160 } },
  }).jpeg({ quality: 95 }).withMetadata({ orientation: 6 }).toBuffer();
  assert.equal((await sharp(orientedJpeg).metadata()).orientation, 6);

  const normalized = await normalizeAiImageBytes(orientedJpeg);
  assert.equal(normalized.ok, true);
  if (!normalized.ok) return;
  const metadata = await sharp(normalized.image.bytes).metadata();
  assert.equal(metadata.format, "webp");
  assert.equal(metadata.width, 3);
  assert.equal(metadata.height, 2);
  assert.equal(metadata.orientation, undefined);
  assert.equal(metadata.exif, undefined);
  assert.equal(metadata.icc, undefined);
  assert.equal(metadata.xmp, undefined);
});

test("transparent input retains alpha at explicit quality while upload buffers are released after vision", async () => {
  const transparentPng = await sharp({
    create: { width: 8, height: 8, channels: 4, background: { r: 200, g: 40, b: 100, alpha: 0.25 } },
  }).png().toBuffer();
  const normalized = await normalizeAiImageBytes(transparentPng);
  assert.equal(normalized.ok, true);
  if (!normalized.ok) return;
  const metadata = await sharp(normalized.image.bytes).metadata();
  assert.equal(metadata.hasAlpha, true);
  assert.equal(metadata.channels, 4);

  const [normalizer, chat, images, schema] = await Promise.all([
    source("src/lib/ai/imageNormalization.ts"),
    source("src/app/api/ai/chat/route.ts"),
    source("src/lib/ai/images.ts"),
    source("prisma/schema.prisma"),
  ]);
  assert.match(normalizer, /webp\(\{ quality: 88, alphaQuality: 100, smartSubsample: true \}\)/);
  assert.match(chat, /parsed\.image = null/);
  assert.match(chat, /validatedImage = null/);
  assert.doesNotMatch(`${images}\n${chat}`, /put\(|writeFile|createWriteStream|BLOB_READ_WRITE_TOKEN/);
  const aiSchema = schema.slice(schema.indexOf("model AiConversation"), schema.indexOf("model EmailSignup"));
  assert.doesNotMatch(aiSchema, /rawImage|imageBytes|imageData|imageUrl\s+String/);
});
