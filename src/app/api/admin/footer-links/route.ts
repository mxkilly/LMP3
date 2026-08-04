import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const links = await prisma.footerLink.findMany({ orderBy: [{ section: "asc" }, { sortOrder: "asc" }] });
  return NextResponse.json({ links });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { label, href, section, sortOrder } = await req.json();
  const link = await prisma.footerLink.create({ data: { label, href, section: section ?? "help", sortOrder: sortOrder ?? 0 } });
  return NextResponse.json({ link });
}
