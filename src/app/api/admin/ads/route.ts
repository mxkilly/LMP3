import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const ads = await prisma.adPlacement.findMany({ orderBy: [{ position: "asc" }, { sortOrder: "asc" }] });
  return NextResponse.json({ ads });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await req.json();
  const ad = await prisma.adPlacement.create({ data });
  return NextResponse.json({ ad });
}
