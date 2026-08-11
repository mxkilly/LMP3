import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, rateLimit } from "@/lib/rateLimit";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const requestUrl = new URL(req.url);
  const origin = req.headers.get("origin");
  if (origin && origin !== requestUrl.origin) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });

  const ip = getClientIp(req);
  if (!(await rateLimit(`review-helpful:${ip}`, 30, 60 * 60 * 1000))) {
    return NextResponse.json({ error: "Too many helpful votes. Please wait." }, { status: 429 });
  }

  const { id } = await params;
  const fingerprint = createHash("sha256")
    .update(`${process.env.AUTH_SECRET || "local-review-vote"}|${ip}|${req.headers.get("user-agent")?.slice(0, 160) || "unknown"}`)
    .digest("hex");

  try {
    const count = await prisma.$transaction(async (tx) => {
      const review = await tx.review.findFirst({ where: { id, isApproved: true }, select: { id: true } });
      if (!review) throw new Error("REVIEW_NOT_FOUND");
      await tx.reviewHelpfulVote.create({ data: { reviewId: id, voterHash: fingerprint } });
      return (await tx.review.update({ where: { id }, data: { helpfulCount: { increment: 1 } }, select: { helpfulCount: true } })).helpfulCount;
    });
    return NextResponse.json({ helpfulCount: count, alreadyVoted: false });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      const review = await prisma.review.findUnique({ where: { id }, select: { helpfulCount: true } });
      return NextResponse.json({ helpfulCount: review?.helpfulCount ?? 0, alreadyVoted: true });
    }
    if (error instanceof Error && error.message === "REVIEW_NOT_FOUND") return NextResponse.json({ error: "Review not found" }, { status: 404 });
    console.error("[reviews/helpful]", error instanceof Error ? error.message : "Vote failed");
    return NextResponse.json({ error: "Unable to record this vote" }, { status: 500 });
  }
}
