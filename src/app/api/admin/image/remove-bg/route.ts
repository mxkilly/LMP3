import { put } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth";

const requestSchema = z.object({ imageUrl: z.string().url().max(2_048) });

export async function POST(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const apiKey = process.env.REMOVE_BG_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Background removal is not configured." }, { status: 503 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: "Persistent image storage is required before processing an image." }, { status: 503 });
  }

  try {
    const { imageUrl } = requestSchema.parse(await req.json());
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
