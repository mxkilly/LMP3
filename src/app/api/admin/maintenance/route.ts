import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const row = await prisma.siteSetting.findUnique({ where: { key: "maintenance_mode" } });
  return NextResponse.json({ maintenance: row?.value === "true" });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { maintenance } = await req.json() as { maintenance: boolean };
  await prisma.siteSetting.upsert({
    where:  { key: "maintenance_mode" },
    update: { value: maintenance ? "true" : "false" },
    create: { key: "maintenance_mode", value: maintenance ? "true" : "false" },
  });

  return NextResponse.json({ ok: true, maintenance });
}
