import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const announcementSchema = z.object({
  message: z.string().trim().min(2).max(180),
  link: z.string().trim().min(1).max(2_048).default("/shop"),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(0),
});

async function requireAdmin() {
  return Boolean(await getAdminSession());
}

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const [announcements, setting] = await Promise.all([
    prisma.announcement.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    prisma.siteSetting.findUnique({ where: { key: "announcement_autoplay_ms" } }),
  ]);
  return NextResponse.json({ announcements, autoplayMs: Number(setting?.value ?? 5000) });
}

export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const announcement = await prisma.announcement.create({ data: announcementSchema.parse(await req.json()) });
    return NextResponse.json({ announcement }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: error.errors[0]?.message ?? "Invalid announcement." }, { status: 400 });
    return NextResponse.json({ error: "Unable to create announcement." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await req.json();
    const id = z.string().cuid().parse(body.id);
    const announcement = await prisma.announcement.update({ where: { id }, data: announcementSchema.partial().parse(body) });
    return NextResponse.json({ announcement });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: error.errors[0]?.message ?? "Invalid announcement update." }, { status: 400 });
    return NextResponse.json({ error: "Unable to update announcement." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Announcement id is required." }, { status: 400 });
  try {
    await prisma.announcement.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Announcement not found." }, { status: 404 });
  }
}
