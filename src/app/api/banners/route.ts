import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const [banners, setting] = await Promise.all([
    prisma.banner.findMany({
      where: { isActive: true, position: "hero" },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.siteSetting.findUnique({ where: { key: "hero_autoplay_ms" } }),
  ]);
  const configured = Number(setting?.value ?? 5500);
  const autoplayMs = Number.isFinite(configured) ? Math.min(30_000, Math.max(2_500, configured)) : 5_500;
  return NextResponse.json({ banners, autoplayMs }, { headers: { "Cache-Control": "no-store" } });
}
