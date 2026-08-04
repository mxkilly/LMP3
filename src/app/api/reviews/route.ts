import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimit, getClientIp, LIMITS } from "@/lib/rateLimit";
import { z } from "zod";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const productId = searchParams.get("productId");
  const slug      = searchParams.get("slug");

  if (!productId && !slug) {
    return NextResponse.json({ error: "productId or slug is required" }, { status: 400 });
  }

  try {
    let resolvedProductId = productId;

    if (!resolvedProductId && slug) {
      const product = await prisma.product.findUnique({
        where: { slug },
        select: { id: true },
      });
      if (!product) return NextResponse.json({ reviews: [], average: 0, total: 0 });
      resolvedProductId = product.id;
    }

    const reviews = await prisma.review.findMany({
      where:   { productId: resolvedProductId!, isApproved: true },
      orderBy: { createdAt: "desc" },
      select: {
        id:         true,
        name:       true,
        rating:     true,
        title:      true,
        body:       true,
        isVerified: true,
        createdAt:  true,
      },
    });

    const average =
      reviews.length > 0
        ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
        : 0;

    return NextResponse.json({
      reviews,
      average: Math.round(average * 10) / 10,
      total:   reviews.length,
    });
  } catch (error) {
    console.error("[reviews/GET]", error);
    return NextResponse.json({ error: "Failed to fetch reviews" }, { status: 500 });
  }
}

const reviewSchema = z.object({
  productId: z.string(),
  name:      z.string().min(2).max(60).trim(),
  rating:    z.number().int().min(1).max(5),
  title:     z.string().max(120).trim().optional(),
  body:      z.string().min(10).max(1200).trim(),
});

export async function POST(req: NextRequest) {
  // Rate limit by IP
  const ip = getClientIp(req);
  if (!(await rateLimit(`review:${ip}`, LIMITS.review.limit, LIMITS.review.windowMs))) {
    return NextResponse.json({ error: "Too many review submissions. Please wait." }, { status: 429 });
  }

  try {
    const data = reviewSchema.parse(await req.json());

    const product = await prisma.product.findUnique({
      where:  { id: data.productId, isActive: true },
      select: { id: true },
    });
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    // Reviews are pending moderation by default — admin must approve via /api/admin/reviews
    const review = await prisma.review.create({
      data: {
        productId:  data.productId,
        name:       data.name,
        rating:     data.rating,
        title:      data.title ?? null,
        body:       data.body,
        isApproved: false,
      },
    });

    return NextResponse.json(
      { review: { id: review.id }, message: "Thank you! Your review will appear after moderation." },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0]?.message ?? "Invalid review data" }, { status: 400 });
    }
    console.error("[reviews/POST]", error);
    return NextResponse.json({ error: "Failed to submit review" }, { status: 500 });
  }
}
