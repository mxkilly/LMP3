import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth";

const requestSchema = z.object({ imageUrl: z.string().url().max(2_048) });

export async function POST(req: NextRequest) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiKey = process.env.REMOVE_BG_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "Background removal is not configured." }, { status: 503 });
  }

  try {
    const { imageUrl } = requestSchema.parse(await req.json());
    const formData = new FormData();
    formData.append("size", "auto");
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

    const image = Buffer.from(await response.arrayBuffer()).toString("base64");
    return NextResponse.json({ dataUrl: `data:image/png;base64,${image}` });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "A valid public image URL is required." }, { status: 400 });
    }
    console.error("[remove-bg]", error);
    return NextResponse.json({ error: "Background removal failed." }, { status: 500 });
  }
}
