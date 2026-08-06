import { NextRequest, NextResponse } from "next/server";
import { rateLimit, getClientIp } from "@/lib/rateLimit";

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await rateLimit(`geocode:${ip}`, 30, 60_000))) {
    return NextResponse.json([], { status: 429 });
  }

  const q = (new URL(req.url).searchParams.get("q") || "").trim().slice(0, 160);
  if (q.length < 3) return NextResponse.json([]);

  try {
    const url =
      `https://nominatim.openstreetmap.org/search` +
      `?q=${encodeURIComponent(q + ", Ghana")}` +
      `&format=json&addressdetails=1&limit=5&countrycodes=gh`;

    const res = await fetch(url, {
      headers: {
        "User-Agent": `LMP3-Store/1.0 (${process.env.NEXT_PUBLIC_SITE_URL || "https://example.invalid"})`,
        "Accept-Language": "en",
        "Referer": "https://lampsi.com",
      },
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(8_000),
    });

    if (!res.ok) return NextResponse.json([]);
    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json([]);
  }
}
