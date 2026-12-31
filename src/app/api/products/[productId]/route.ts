import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { rankDiscoveryProducts, type DiscoveryInterest, type DiscoveryProduct } from "@/lib/productDiscovery";
import { discoveryIdentityHash, isValidDiscoverySessionId } from "@/lib/productDiscovery.server";
import { prisma } from "@/lib/prisma";
import { coverNote, lookCoverIds } from "@/lib/lookbook";
import { outfitChoices, styleProfile } from "@/lib/styleEdits";

const productInclude = {
  images: { orderBy: { position: "asc" } },
  variants: { where: { isActive: true } },
  category: { include: { parent: { include: { parent: true } } } },
  reviews: { where: { isApproved: true }, select: { rating: true, fit: true } },
  sizeMeasurements: { orderBy: { sizeLabel: "asc" } },
  visualizations: { where: { status: "READY" }, orderBy: { updatedAt: "desc" } },
} as const;

const recommendationInclude = {
  category: { select: { slug: true, name: true } },
  images: { orderBy: { position: "asc" }, take: 2 },
  variants: { where: { isActive: true } },
} as const;

function values(value: string): string[] {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

function discoveryProduct(product: {
  id: string;
  categoryId: string;
  tags: string;
  price: number;
  isActive: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  isNew: boolean;
  variants: Array<{ color: string | null; stock: number }>;
}): DiscoveryProduct {
  return {
    id: product.id,
    categoryId: product.categoryId,
    tags: values(product.tags),
    colors: [...new Set(product.variants.map((variant) => variant.color).filter((color): color is string => Boolean(color)))],
    price: Number(product.price),
    stock: product.variants.reduce((sum, variant) => sum + Math.max(0, variant.stock), 0),
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    isTrending: product.isTrending,
    isNew: product.isNew,
  };
}

function addScore(scores: Record<string, number>, value: string | null | undefined, weight: number) {
  const key = value?.trim().toLowerCase();
  if (key) scores[key] = (scores[key] ?? 0) + weight;
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ productId: string }> }) {
  try {
    /* This segment resolves either identifier. The storefront product page links
       by slug, while wishlist, checkout and the media/visualization routes pass
       the product id — so try the slug first and fall back to the id. */
    const { productId } = await params;
    let product = await prisma.product.findUnique({ where: { slug: productId, isActive: true }, include: productInclude });
    if (!product) {
      product = await prisma.product.findUnique({ where: { id: productId, isActive: true }, include: productInclude });
    }
    if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });

    const categoryFamilyIds = [product.categoryId];
    if (product.category.parentId) {
      const family = await prisma.category.findMany({
        where: { isActive: true, OR: [{ id: product.category.parentId }, { parentId: product.category.parentId }] },
        select: { id: true },
      });
      categoryFamilyIds.push(...family.map((category) => category.id));
    }

    const candidateBase = {
      isActive: true,
      category: { isActive: true },
      variants: { some: { isActive: true, stock: { gt: 0 } } },
    } as const;
    const scoped = await prisma.product.findMany({
      where: { ...candidateBase, categoryId: { in: [...new Set(categoryFamilyIds)] }, id: { notIn: [product.id] } },
      orderBy: [{ isFeatured: "desc" }, { isTrending: "desc" }, { createdAt: "desc" }],
      take: 40,
      include: recommendationInclude,
    });
    const fallback = await prisma.product.findMany({
      where: { ...candidateBase, id: { notIn: [product.id, ...scoped.map((candidate) => candidate.id)] } },
      orderBy: [{ isFeatured: "desc" }, { isTrending: "desc" }, { createdAt: "desc" }],
      take: 40,
      include: recommendationInclude,
    });
    const note = coverNote(product.images[0]?.id);
    const profile = styleProfile(product, note);
    const candidates = [...scoped, ...fallback];
    // Explicit pairings should survive the recency limit on generic suggestions.
    if (profile.look) {
      const paired = await prisma.product.findMany({
        where: {
          ...candidateBase,
          id: { notIn: [product.id, ...candidates.map(item => item.id)] },
          OR: [{ tags: { contains: `look:${profile.look}` } }, { images: { some: { id: { in: lookCoverIds(profile.look) } } } }],
        },
        take: 12, include: recommendationInclude,
      });
      candidates.push(...paired);
    }

    const interest: DiscoveryInterest = { categoryScores: {}, tagScores: {}, colorScores: {}, purchasedProductIds: [] };
    const browserSessionId = request.headers.get("x-lampsi-discovery-session");
    const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
    if (secret && isValidDiscoverySessionId(browserSessionId)) {
      const session = await getSession();
      const identityHash = discoveryIdentityHash(session ? { userId: session.userId } : { sessionId: browserSessionId }, secret);
      const lookback = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
      const interactions = await prisma.productInteraction.findMany({
        where: { identityHash, day: { gte: lookback }, expiresAt: { gt: new Date() } },
        select: {
          weight: true,
          product: { select: { categoryId: true, tags: true, variants: { where: { isActive: true }, select: { color: true } } } },
        },
      });
      for (const interaction of interactions) {
        addScore(interest.categoryScores!, interaction.product.categoryId, interaction.weight);
        for (const tag of values(interaction.product.tags)) addScore(interest.tagScores!, tag, interaction.weight);
        for (const variant of interaction.product.variants) addScore(interest.colorScores!, variant.color, interaction.weight);
      }
      if (session) {
        const purchases = await prisma.orderItem.findMany({
          where: { order: { userId: session.userId, status: { not: "CANCELLED" }, paymentStatus: { not: "REFUNDED" } } },
          select: { productId: true },
          distinct: ["productId"],
        });
        interest.purchasedProductIds = purchases.map((purchase) => purchase.productId);
      }
    }

    const candidateById = new Map(candidates.map((candidate) => [candidate.id, candidate]));
    const ranked = rankDiscoveryProducts({
      anchor: discoveryProduct(product),
      candidates: candidates.map(discoveryProduct),
      interest,
    }).flatMap((entry) => {
      const candidate = candidateById.get(entry.product.id);
      return candidate ? [candidate] : [];
    });

    const { outfit, similar } = outfitChoices<(typeof candidates)[number]>(product, ranked, coverNote);
    const outfitIds = new Set(outfit.map(item => item.id));
    const related = similar.length ? similar : ranked.filter(item => !outfitIds.has(item.id)).slice(0, 6);
    return NextResponse.json({
      product: { ...product, photoDetail: note?.detail, photoColour: profile.tone, occasions: profile.occasions },
      related, outfit, hasSimilar: similar.length > 0,
    });
  } catch (error) {
    console.error("[products/:productId]", error);
    return NextResponse.json({ error: "Failed to fetch product" }, { status: 500 });
  }
}
