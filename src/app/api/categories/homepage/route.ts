import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const categories = await prisma.category.findMany({
    where: { isActive: true, showOnHomepage: true },
    orderBy: [
      { homepageOrder: "asc" },
      { sortOrder: "asc" },
      { name: "asc" },
    ],
    select: {
      id: true, name: true, slug: true, image: true,
      homepageLabel: true, homepageSubtitle: true, homepageOrder: true,
    },
  });
  return NextResponse.json(
    { categories },
    { headers: { "Cache-Control": "no-store" } },
  );
}
