import { NextResponse } from "next/server";
import { getHomepageCategories } from "@/lib/categoryData";

export const dynamic = "force-dynamic";

export async function GET() {
  const categories = await getHomepageCategories();
  return NextResponse.json(
    { categories },
    { headers: { "Cache-Control": "no-store" } },
  );
}
