import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const PUBLIC_KEYS = ["footer_show_payment_badges", "footer_show_social", "site_name"];

export async function GET() {
  const rows = await prisma.siteSetting.findMany({ where: { key: { in: PUBLIC_KEYS } } });
  return NextResponse.json({ settings: Object.fromEntries(rows.map((row) => [row.key, row.value])) }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
}
