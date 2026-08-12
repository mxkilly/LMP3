import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit, getClientIp, LIMITS } from "@/lib/rateLimit";
import { parseReviewFit, parseReviewSort, REVIEW_FIT_OPTIONS } from "@/lib/reviews";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const productId = searchParams.get("productId");
  const slug = searchParams.get("slug");
  if (!productId && !slug) return NextResponse.json({ error: "productId or slug is required" }, { status: 400 });

  try {
    let resolvedProductId = productId;
    if (!resolvedProductId && slug) {
      const product = await prisma.product.findUnique({ where: { slug, isActive: true }, select: { id: true } });
      if (!product) return NextResponse.json({ reviews: [], summary: { average: 0, total: 0, ratings: {}, fits: {} }, total: 0, page: 1, pages: 1 });
      resolvedProductId = product.id;
    }

    const parsedRating = Number.parseInt(searchParams.get("rating") || "", 10);
    const rating = parsedRating >= 1 && parsedRating <= 5 ? parsedRating : null;
    const fit = parseReviewFit(searchParams.get("fit"));
    const sort = parseReviewSort(searchParams.get("sort"));
    const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(24, Math.max(1, Number.parseInt(searchParams.get("limit") || "6", 10) || 6));
    const approvedWhere = { productId: resolvedProductId!, isApproved: true };
    const filteredWhere = { ...approvedWhere, ...(rating ? { rating } : {}), ...(fit ? { fit } : {}) };
    const orderBy: Prisma.ReviewOrderByWithRelationInput[] = sort === "helpful"
      ? [{ helpfulCount: "desc" }, { createdAt: "desc" }]
      : sort === "highest"
      ? [{ rating: "desc" }, { createdAt: "desc" }]
      : sort === "lowest"
      ? [{ rating: "asc" }, { createdAt: "desc" }]
      : [{ createdAt: "desc" }];

    const [reviews, total, aggregate, ratingGroups, fitGroups] = await Promise.all([
      prisma.review.findMany({
        where: filteredWhere,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        select: { id: true, name: true, rating: true, title: true, body: true, fit: true, helpfulCount: true, isVerified: true, createdAt: true },
      }),
      prisma.review.count({ where: filteredWhere }),
      prisma.review.aggregate({ where: approvedWhere, _avg: { rating: true }, _count: { _all: true } }),
      prisma.review.groupBy({ by: ["rating"], where: approvedWhere, _count: { _all: true } }),
      prisma.review.groupBy({ by: ["fit"], where: { ...approvedWhere, fit: { not: null } }, _count: { _all: true } }),
    ]);

    return NextResponse.json({
      reviews,
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      summary: {
        average: Math.round(Number(aggregate._avg.rating || 0) * 10) / 10,
        total: aggregate._count._all,
        ratings: Object.fromEntries(ratingGroups.map((group) => [group.rating, group._count._all])),
        fits: Object.fromEntries(fitGroups.flatMap((group) => group.fit ? [[group.fit, group._count._all]] : [])),
      },
    });
  } catch (error) {
    console.error("[reviews/GET]", error instanceof Error ? error.message : "Query failed");
    return NextResponse.json({ error: "Failed to fetch reviews" }, { status: 500 });
  }
}

const reviewSchema = z.object({
  productId: z.string().min(1),
  name: z.string().min(2).max(60).trim(),
  rating: z.number().int().min(1).max(5),
  title: z.string().max(120).trim().optional(),
  body: z.string().min(10).max(1200).trim(),
  fit: z.enum(REVIEW_FIT_OPTIONS.map((option) => option.value) as ["RUNS_SMALL", "TRUE_TO_SIZE", "RUNS_LARGE"]).optional(),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await rateLimit(`review:${ip}`, LIMITS.review.limit, LIMITS.review.windowMs))) {
    return NextResponse.json({ error: "Too many review submissions. Please wait." }, { status: 429 });
  }

  try {
    const data = reviewSchema.parse(await req.json());
    const product = await prisma.product.findUnique({ where: { id: data.productId, isActive: true }, select: { id: true } });
    if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });

    const review = await prisma.review.create({
      data: {
        productId: data.productId,
        name: data.name,
        rating: data.rating,
        title: data.title || null,
        body: data.body,
        fit: data.fit || null,
        isApproved: false,
      },
    });
    return NextResponse.json({ review: { id: review.id }, message: "Thank you! Your review will appear after moderation." }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: error.errors[0]?.message ?? "Invalid review data" }, { status: 400 });
    console.error("[reviews/POST]", error instanceof Error ? error.message : "Create failed");
    return NextResponse.json({ error: "Failed to submit review" }, { status: 500 });
  }
}
