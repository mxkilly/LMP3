import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const [announcements, setting] = await Promise.all([
    prisma.announcement.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    prisma.siteSetting.findUnique({ where: { key: "announcement_autoplay_ms" } }),
  ]);
  const configured = Number(setting?.value ?? 5000);
  const autoplayMs = Number.isFinite(configured) ? Math.min(30_000, Math.max(2_500, configured)) : 5_000;
  return NextResponse.json({ announcements, autoplayMs }, { headers: { "Cache-Control": "no-store" } });
}
