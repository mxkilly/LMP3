import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resolveAiPrincipal } from "@/lib/ai/security";
import {
  productVisualizationSourceVersion,
  visualizationPresentations,
  visualizationRetryable,
} from "@/lib/productVisualization";
import {
  generateProductVisualization,
  getProductVisualModel,
  productVisualizationEnvironmentReady,
  productVisualizationErrorCode,
} from "@/lib/productVisualization.server";
import { getPublicSettings } from "@/lib/siteSettings.server";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";

const requestSchema = z.object({
  sourceImageId: z.string().cuid(),
  presentation: z.enum(["FEMALE", "MALE"]),
}).strict();

function withGuestCookie(response: NextResponse, cookie?: string) {
  if (cookie) response.headers.set("Set-Cookie", cookie);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ productId: string }> }) {
  const settings = await getPublicSettings();
  if (settings.ai_product_visualization_enabled !== "true") {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  if (!productVisualizationEnvironmentReady()) {
    return NextResponse.json({ error: "AI visualization is not available right now." }, { status: 503 });
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid catalog image and model presentation." }, { status: 400 });
  const { productId } = await params;
  const product = await prisma.product.findFirst({
    where: { id: productId, isActive: true },
    select: {
      id: true,
      name: true,
      description: true,
      tags: true,
      category: { select: { name: true, parent: { select: { name: true, parent: { select: { name: true } } } } } },
      images: { where: { id: parsed.data.sourceImageId }, take: 1 },
    },
  });
  const sourceImage = product?.images[0];
  if (!product || !sourceImage) return NextResponse.json({ error: "Catalog image not found." }, { status: 404 });
  const categoryPath = [product.category.parent?.parent?.name, product.category.parent?.name, product.category.name].filter((value): value is string => Boolean(value));
  if (!visualizationPresentations(categoryPath, product.tags).includes(parsed.data.presentation)) {
    return NextResponse.json({ error: "That presentation is not available for this product." }, { status: 400 });
  }

  const model = getProductVisualModel();
  const sourceVersion = productVisualizationSourceVersion(sourceImage);
  const cacheWhere = {
    productId_sourceImageId_sourceVersion_presentation_model: {
      productId,
      sourceImageId: sourceImage.id,
      sourceVersion,
      presentation: parsed.data.presentation,
      model,
    },
  } as const;
  let cached = await prisma.productVisualization.findUnique({ where: cacheWhere });
  if (cached?.status === "READY" && cached.imageUrl) {
    return withGuestCookie(NextResponse.json({ status: "READY", imageUrl: cached.imageUrl, cached: true }));
  }
  if (cached?.status === "PENDING" && !visualizationRetryable(cached.status, cached.updatedAt)) {
    return withGuestCookie(NextResponse.json({ status: "PENDING" }, { status: 202 }));
  }
  const staleBefore = new Date(Date.now() - 2 * 60 * 1000);
  await prisma.productVisualization.updateMany({
    where: {
      productId,
      model,
      status: "PENDING",
      updatedAt: { lt: staleBefore },
      ...(cached ? { NOT: { id: cached.id } } : {}),
    },
    data: { status: "FAILED", errorCode: "STALE" },
  });
  const otherActive = await prisma.productVisualization.findFirst({
    where: { productId, model, status: "PENDING", updatedAt: { gte: staleBefore }, ...(cached ? { NOT: { id: cached.id } } : {}) },
    select: { id: true },
  });
  if (otherActive) return withGuestCookie(NextResponse.json({ status: "PENDING" }, { status: 202 }));

  const principal = await resolveAiPrincipal(request);
  const cookie = principal.kind === "guest" ? principal.setCookie : undefined;
  if (!(await rateLimit(`product-visualization:${principal.principalHash}`, 3, 60 * 60 * 1000))) {
    return withGuestCookie(NextResponse.json({ error: "AI visualization limit reached. Please try again later." }, { status: 429 }), cookie);
  }

  if (!cached) {
    try {
      cached = await prisma.productVisualization.create({
        data: { productId, sourceImageId: sourceImage.id, sourceVersion, presentation: parsed.data.presentation, model, status: "PENDING" },
      });
    } catch (error) {
      if ((error as { code?: string }).code !== "P2002") throw error;
      cached = await prisma.productVisualization.findUnique({ where: cacheWhere });
      return withGuestCookie(NextResponse.json(cached?.status === "READY" && cached.imageUrl ? { status: "READY", imageUrl: cached.imageUrl, cached: true } : { status: "PENDING" }, { status: cached?.status === "READY" ? 200 : 202 }), cookie);
    }
  } else {
    let claimed: { count: number };
    try {
      claimed = await prisma.productVisualization.updateMany({
        where: { id: cached.id, OR: [{ status: "FAILED" }, { status: "PENDING", updatedAt: { lt: staleBefore } }] },
        data: { status: "PENDING", imageUrl: null, errorCode: null },
      });
    } catch (error) {
      if ((error as { code?: string }).code !== "P2002") throw error;
      return withGuestCookie(NextResponse.json({ status: "PENDING" }, { status: 202 }), cookie);
    }
    if (!claimed.count) return withGuestCookie(NextResponse.json({ status: "PENDING" }, { status: 202 }), cookie);
  }

  try {
    const imageUrl = await generateProductVisualization({
      productId,
      productName: product.name,
      productDescription: product.description,
      productTags: product.tags,
      sourceImage,
      sourceVersion,
      presentation: parsed.data.presentation,
      model,
      requestOrigin: request.nextUrl.origin,
      principalHash: principal.principalHash,
    });
    await prisma.productVisualization.update({ where: { id: cached.id }, data: { status: "READY", imageUrl, errorCode: null } });
    return withGuestCookie(NextResponse.json({ status: "READY", imageUrl, cached: false }), cookie);
  } catch (error) {
    const errorCode = productVisualizationErrorCode(error);
    await prisma.productVisualization.update({ where: { id: cached.id }, data: { status: "FAILED", imageUrl: null, errorCode } }).catch(() => undefined);
    const status = errorCode === "TIMEOUT" ? 504 : 502;
    return withGuestCookie(NextResponse.json({ error: "AI visualization could not be created. The original product photos are still available.", errorCode }, { status }), cookie);
  }
}
