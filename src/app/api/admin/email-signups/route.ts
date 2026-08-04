import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";

export async function GET() {
  const ok = await getAdminSession();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const signups = await prisma.emailSignup.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ signups, total: signups.length });
}
