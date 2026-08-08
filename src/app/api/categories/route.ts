import { NextResponse } from "next/server";
import { getActiveCategoryTree } from "@/lib/categoryData";

export async function GET() {
  try {
    const categories = await getActiveCategoryTree();
    return NextResponse.json({ categories });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to fetch categories" },
      { status: 500 }
    );
  }
}
