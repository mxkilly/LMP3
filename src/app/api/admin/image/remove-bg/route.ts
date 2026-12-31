import { put } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import sharp from "sharp";
import { getAdminSession } from "@/lib/auth";

const requestSchema = z.object({ imageUrl: z.string().url().max(2_048) });
const MAX_FAL_IMAGE_BYTES = 25_000_000;

async function readBoundedImage(response: Response): Promise<Buffer | null> {
  if (!response.body) return null;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_FAL_IMAGE_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    return Buffer.concat(chunks, length);
  } finally {
    reader.releaseLock();
  }
}

export async function POST(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const provider = process.env.BACKGROUND_REMOVAL_PROVIDER || "removebg";
  if (provider !== "fal" && provider !== "removebg") {
    return NextResponse.json({ error: "Unknown background removal provider." }, { status: 503 });
  }
  const apiKey = provider === "fal" ? process.env.FAL_KEY : process.env.REMOVE_BG_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Background removal is not configured." }, { status: 503 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: "Persistent image storage is required before processing an image." }, { status: 503 });
  }

  try {
    const { imageUrl } = requestSchema.parse(await req.json());
    if (provider === "fal") {
      // fal fetches this public catalog image; never pass local/private URLs to a paid provider.
      const source = new URL(imageUrl);
      if (source.protocol !== "https:" || !source.hostname.endsWith(".public.blob.vercel-storage.com") || source.username || source.password) {
        return NextResponse.json({ error: "Use a publicly uploaded LAMPSI image for background removal." }, { status: 400 });
      }
      const response = await fetch("https://fal.run/bria/rmbg-3", {
        method: "POST",
        headers: { Authorization: `Key ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ image_url: imageUrl, sync_mode: true }),
        signal: AbortSignal.timeout(45_000),
        cache: "no-store",
      });
      if (!response.ok) return NextResponse.json({ error: "fal background removal failed. The original image is unchanged." }, { status: 502 });
      const result = await response.json() as { image?: { url?: unknown; content_type?: unknown } };
      if (typeof result.image?.url !== "string" || result.image.content_type !== "image/png") {
        return NextResponse.json({ error: "fal returned an unexpected image format." }, { status: 502 });
      }
      const resultUrl = new URL(result.image.url);
      if (resultUrl.protocol !== "https:" || !/(^|\.)fal\.media$/.test(resultUrl.hostname) || resultUrl.username || resultUrl.password) {
        return NextResponse.json({ error: "fal returned an untrusted image location." }, { status: 502 });
      }
      const imageResponse = await fetch(resultUrl, { redirect: "error", signal: AbortSignal.timeout(30_000), cache: "no-store" });
      if (!imageResponse.ok || !imageResponse.headers.get("content-type")?.startsWith("image/png") || Number(imageResponse.headers.get("content-length") || 0) > MAX_FAL_IMAGE_BYTES) {
        return NextResponse.json({ error: "fal returned an invalid or oversized image." }, { status: 502 });
      }
      const bytes = await readBoundedImage(imageResponse);
      if (!bytes) return NextResponse.json({ error: "fal returned an oversized image." }, { status: 502 });
      const metadata = await sharp(bytes, { limitInputPixels: 50_000_000 }).metadata();
      if (metadata.format !== "png" || !metadata.hasAlpha) {
        return NextResponse.json({ error: "fal did not return a transparent PNG." }, { status: 502 });
      }
      const processedImage = await sharp(bytes, { limitInputPixels: 50_000_000 }).webp({ quality: 90 }).toBuffer();
      const blob = await put(`uploads/background-removed-${crypto.randomUUID()}.webp`, processedImage, {
        access: "public",
        addRandomSuffix: true,
        contentType: "image/webp",
      });
      return NextResponse.json({ url: blob.url, format: "webp" });
    }
    const formData = new FormData();
    // `auto` is capped at 25 MP by remove.bg for backwards compatibility.
    // WebP supports the provider's full 50 MP output while retaining alpha.
    formData.append("size", "50MP");
    formData.append("format", "webp");
    formData.append("image_url", imageUrl);

    const response = await fetch("https://api.remove.bg/v1.0/removebg", {
      method: "POST",
      headers: { "X-Api-Key": apiKey },
      body: formData,
    });

    if (!response.ok) {
      const detail = await response.json().catch(() => null) as { errors?: { title?: string }[] } | null;
      return NextResponse.json({ error: detail?.errors?.[0]?.title ?? "Background removal failed." }, { status: 502 });
    }

    const processedImage = new Blob([await response.arrayBuffer()], { type: "image/webp" });
    const blob = await put(`uploads/background-removed-${crypto.randomUUID()}.webp`, processedImage, {
      access: "public",
      addRandomSuffix: true,
      contentType: "image/webp",
    });

    return NextResponse.json({
      url: blob.url,
      format: "webp",
    });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "A valid public image URL is required." }, { status: 400 });
    console.error("[remove-bg] provider request failed");
    return NextResponse.json({ error: "Background removal failed. The original image is unchanged." }, { status: 500 });
  }
}
