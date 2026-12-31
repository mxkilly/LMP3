import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveActiveCategoryScope } from "@/lib/categoryData";
import type { Prisma } from "@prisma/client";
import { filterStyles, type StyleFacets } from "@/lib/styleEdits";
import { coverNote } from "@/lib/lookbook";
import { sizeTokens } from "@/lib/productVariants";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    // Fast path: fetch by specific IDs (recently viewed)
    const idsParam = searchParams.get("ids");
    if (idsParam) {
      const ids = idsParam.split(",").filter(Boolean).slice(0, 20);
      const products = await prisma.product.findMany({
        where: { id: { in: ids }, isActive: true },
        include: {
          images: { orderBy: { position: "asc" }, take: 2 },
          variants: { where: { isActive: true } },
          category: { select: { name: true, slug: true } },
        },
      });
      // Return in requested order
      const map = Object.fromEntries(products.map((p) => [p.id, p]));
      const ordered = ids.map((id) => map[id]).filter(Boolean);
      return NextResponse.json({ products: ordered, total: ordered.length, page: 1, limit: ordered.length });
    }

    const category = searchParams.get("category");
    const subcategory = searchParams.get("sub");
    const sort = searchParams.get("sort") || "newest";
    const search = searchParams.get("search");
    const parsedMinPrice = Number.parseFloat(searchParams.get("minPrice") || "0");
    const parsedMaxPrice = Number.parseFloat(searchParams.get("maxPrice") || "999999");
    const minPrice = Number.isFinite(parsedMinPrice) ? Math.max(0, parsedMinPrice) : 0;
    const maxPrice = Number.isFinite(parsedMaxPrice) ? Math.max(minPrice, parsedMaxPrice) : 999999;
    const isNew = searchParams.get("isNew") === "true";
    const isTrending = searchParams.get("isTrending") === "true";
    const isFeatured = searchParams.get("isFeatured") === "true";
    const sale = searchParams.get("sale") === "true";
    const size = searchParams.get("size") || "";
    const parsedLimit = Number.parseInt(searchParams.get("limit") || "20", 10);
    const parsedPage = Number.parseInt(searchParams.get("page") || "1", 10);
    const limit = Number.isFinite(parsedLimit) ? Math.min(120, Math.max(1, parsedLimit)) : 24;
    const page = Number.isFinite(parsedPage) ? Math.max(1, parsedPage) : 1;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {
      isActive: true,
      price: { gte: minPrice, lte: maxPrice },
    };

    let resolvedCategory: Awaited<ReturnType<typeof resolveActiveCategoryScope>> = null;
    if (category && category !== "sale") {
      resolvedCategory = await resolveActiveCategoryScope(category, subcategory);
      if (!resolvedCategory) {
        return NextResponse.json({ products: [], total: 0, page, limit, category: null });
      }
      if (resolvedCategory.fallbackIds) where.id = { in: resolvedCategory.fallbackIds };
      else where.categoryId = { in: resolvedCategory.categoryIds };
    }
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { description: { contains: search } },
        { tags: { contains: search } },
      ];
    }
    if (isNew) where.isNew = true;
    if (isTrending) where.isTrending = true;
    if (isFeatured) where.isFeatured = true;
    if (sale || category === "sale") where.comparePrice = { gt: prisma.product.fields.price };
    const color = searchParams.get("color")?.trim() || "";
    const occasion = searchParams.get("occasion") || "";
    const within = searchParams.get("within")?.trim().slice(0, 100) || "";
    const inStock = searchParams.get("inStock") === "true";
    let facets: StyleFacets | undefined;
    if (searchParams.get("facets") === "true" || size || color || occasion || within || inStock) {
      // Project metadata before pagination so filters span all results, including
      // older rows with multiple sizes in one variant. Only hydrate one page.
      const rows = await prisma.product.findMany({
        where, orderBy: { createdAt: "desc" },
        select: {
          id: true, name: true, tags: true, category: { select: { slug: true } },
          fabric: true, description: true,
          variants: { where: { isActive: true }, select: { color: true, size: true, stock: true } },
          images: { orderBy: { position: "asc" }, take: 1, select: { id: true, url: true } },
        },
      });
      const result = filterStyles(rows, { size, color, occasion, within, inStock }, coverNote, sizeTokens);
      facets = result.facets;
      if (result.matches.length !== rows.length) where.id = { in: result.matches.map(row => row.id) };
    }

    const orderBy: Prisma.ProductOrderByWithRelationInput | Prisma.ProductOrderByWithRelationInput[] =
      sort === "price-asc"
        ? { price: "asc" }
        : sort === "price-desc"
        ? { price: "desc" }
        : sort === "trending"
        ? [{ isTrending: "desc" }, { createdAt: "desc" }]
        : sort === "featured"
        ? [{ isFeatured: "desc" }, { isTrending: "desc" }, { createdAt: "desc" }]
        : { createdAt: "desc" };

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy: [...(Array.isArray(orderBy) ? orderBy : [orderBy]), { id: "asc" }],
        skip,
        take: limit,
        include: {
          images: { orderBy: { position: "asc" }, take: 2 },
          variants: { where: { isActive: true } },
          category: { select: { name: true, slug: true } },
          reviews: { where: { isApproved: true }, select: { rating: true } },
        },
      }),
      prisma.product.count({ where }),
    ]);

    return NextResponse.json({
      products: products.map(({ reviews, ...product }) => ({
        ...product,
        ratingSummary: reviews.length ? { count: reviews.length, average: reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length } : null,
      })),
      facets,
      total,
      page,
      limit,
      category: resolvedCategory ? {
        requested: resolvedCategory.requested,
        selected: resolvedCategory.selected,
      } : null,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to fetch products" },
      { status: 500 }
    );
  }
}
