import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { MAX_PRODUCT_IMAGES } from "@/lib/productImages";

function escapeCsv(value: unknown): string {
  const raw = String(value ?? "");
  // Prevent spreadsheet formula execution when exported user content is opened.
  const str = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET() {
  const ok = await getAdminSession();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const products = await prisma.product.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      category: { select: { name: true, slug: true } },
      images: { orderBy: { position: "asc" }, take: MAX_PRODUCT_IMAGES },
      variants: true,
    },
  });

  const headers = [
    "ID", "Name", "Slug", "Category", "Category Slug", "Price", "Compare Price",
    "Active", "Featured", "New", "Trending",
    "Tags", "Fabric", "Care Guide", "Description",
    ...Array.from({ length: MAX_PRODUCT_IMAGES }, (_, index) => `Image ${index + 1}`),
    "Variants (size:color:stock:sku)",
  ];

  const rows = products.map((p) => [
    p.id,
    p.name,
    p.slug,
    p.category.name,
    p.category.slug,
    p.price.toFixed(2),
    p.comparePrice?.toFixed(2) ?? "",
    p.isActive ? "true" : "false",
    p.isFeatured ? "true" : "false",
    p.isNew ? "true" : "false",
    p.isTrending ? "true" : "false",
    p.tags,
    p.fabric ?? "",
    p.careGuide ?? "",
    p.description ?? "",
    ...Array.from({ length: MAX_PRODUCT_IMAGES }, (_, index) => p.images[index]?.url ?? ""),
    p.variants
      .map((v) => `${v.size ?? ""}:${v.color ?? ""}:${v.stock}:${v.sku ?? ""}`)
      .join("|"),
  ]);

  const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="products-${new Date().toISOString().slice(0,10)}.csv"`,
    },
  });
}
