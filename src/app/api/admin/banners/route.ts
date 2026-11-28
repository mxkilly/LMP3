import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth";
import {
  heroBannerSchema,
  heroDisplayEnabled,
  heroDisplaySettingSchema,
  heroDisplaySettingValue,
  heroSlideshowTimingSchema,
} from "@/lib/heroBanners";
import { prisma } from "@/lib/prisma";

async function requireAdmin() {
  return Boolean(await getAdminSession());
}

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const [banners, autoplay, heroDisplay] = await Promise.all([
    prisma.banner.findMany({ orderBy: [{ position: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }] }),
    prisma.siteSetting.findUnique({ where: { key: "hero_autoplay_ms" } }),
    prisma.siteSetting.findUnique({ where: { key: "storefront_hero_enabled" } }),
  ]);
  return NextResponse.json({
    banners,
    autoplayMs: Number(autoplay?.value ?? 5500),
    heroEnabled: heroDisplayEnabled(heroDisplay?.value),
  });
}

export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const data = heroBannerSchema.parse(await req.json());
    const banner = await prisma.banner.create({ data });
    return NextResponse.json({ banner }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: error.errors[0]?.message ?? "Invalid banner." }, { status: 400 });
    console.error("[admin/banners/POST]", error);
    return NextResponse.json({ error: "Unable to create banner." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await req.json();
    const id = z.string().cuid().parse(body.id);
    const data = heroBannerSchema.partial().parse(body);
    const banner = await prisma.banner.update({ where: { id }, data });
    return NextResponse.json({ banner });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: error.errors[0]?.message ?? "Invalid banner update." }, { status: 400 });
    return NextResponse.json({ error: "Unable to update banner." }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await req.json();
    const display = heroDisplaySettingSchema.safeParse(body);
    if (display.success) {
      const value = heroDisplaySettingValue(display.data.heroEnabled);
      await prisma.siteSetting.upsert({
        where: { key: "storefront_hero_enabled" },
        update: { value },
        create: { key: "storefront_hero_enabled", value },
      });
      return NextResponse.json({ ok: true, heroEnabled: display.data.heroEnabled });
    }

    const timing = heroSlideshowTimingSchema.parse(body);
    await prisma.$transaction([
      prisma.siteSetting.upsert({
        where: { key: "hero_autoplay_ms" },
        update: { value: String(timing.hero_autoplay_ms) },
        create: { key: "hero_autoplay_ms", value: String(timing.hero_autoplay_ms) },
      }),
      prisma.siteSetting.upsert({
        where: { key: "announcement_autoplay_ms" },
        update: { value: String(timing.announcement_autoplay_ms) },
        create: { key: "announcement_autoplay_ms", value: String(timing.announcement_autoplay_ms) },
      }),
    ]);
    return NextResponse.json({ ok: true, ...timing });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Slideshow timing must be between 2.5 and 30 seconds." }, { status: 400 });
    }
    console.error("[admin/banners/PUT] unable to save slideshow timing");
    return NextResponse.json({ error: "Unable to save slideshow timing." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Banner id is required." }, { status: 400 });
  try {
    await prisma.banner.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Banner not found." }, { status: 404 });
  }
}
