import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { formatPrice } from "@/lib/utils";
import { deliveryAnnouncement } from "@/lib/deliveryRegions";

export const dynamic = "force-dynamic";

export async function GET() {
  const [entries, setting, threshold] = await Promise.all([
    prisma.announcement.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    prisma.siteSetting.findUnique({ where: { key: "announcement_autoplay_ms" } }),
    prisma.siteSetting.findUnique({ where: { key: "free_delivery_threshold" } }),
  ]);
  const announcements = entries.map(entry => deliveryAnnouncement(entry, Number(threshold?.value), formatPrice));
  const configured = Number(setting?.value ?? 5000);
  const autoplayMs = Number.isFinite(configured) ? Math.min(30_000, Math.max(2_500, configured)) : 5_000;
  return NextResponse.json({ announcements, autoplayMs }, { headers: { "Cache-Control": "no-store" } });
}
