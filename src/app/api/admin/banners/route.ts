import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const optionalUrl = z.string().url().max(2_048).or(z.literal("")) .optional().transform((value) => value || null);
const optionalHref = z.string().max(2_048).optional().transform((value) => value?.trim() || null);
const bannerSchema = z.object({
  title: z.string().trim().min(2).max(120),
  subtitle: z.string().trim().max(240).optional().transform((value) => value || null),
  imageUrl: z.string().url().max(2_048),
  mobileImageUrl: optionalUrl,
  link: optionalHref,
  ctaText: z.string().trim().min(1).max(40).default("Shop Now"),
  secondaryLink: optionalHref,
  secondaryCtaText: z.string().trim().max(40).optional().transform((value) => value || null),
  position: z.literal("hero").default("hero"),
  sortOrder: z.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

async function requireAdmin() {
  return Boolean(await getAdminSession());
}

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const [banners, autoplay] = await Promise.all([
    prisma.banner.findMany({ orderBy: [{ position: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }] }),
    prisma.siteSetting.findUnique({ where: { key: "hero_autoplay_ms" } }),
  ]);
  return NextResponse.json({ banners, autoplayMs: Number(autoplay?.value ?? 5500) });
}

export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const data = bannerSchema.parse(await req.json());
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
    const data = bannerSchema.partial().parse(body);
    const banner = await prisma.banner.update({ where: { id }, data });
    return NextResponse.json({ banner });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: error.errors[0]?.message ?? "Invalid banner update." }, { status: 400 });
    return NextResponse.json({ error: "Unable to update banner." }, { status: 500 });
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
