import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import {
  PRODUCT_INTERACTION_WEIGHTS,
  productInteractionExpiry,
  startOfUtcInteractionDay,
} from "@/lib/productDiscovery";
import { discoveryIdentityHash, isValidDiscoverySessionId } from "@/lib/productDiscovery.server";
import { prisma } from "@/lib/prisma";
import { getClientIp, rateLimit } from "@/lib/rateLimit";

const eventTypes = Object.keys(PRODUCT_INTERACTION_WEIGHTS) as [
  keyof typeof PRODUCT_INTERACTION_WEIGHTS,
  ...(keyof typeof PRODUCT_INTERACTION_WEIGHTS)[],
];
const eventSchema = z.object({
  productId: z.string().cuid(),
  eventType: z.enum(eventTypes),
  sessionId: z.string().max(80).optional(),
}).strict();

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  if (!(await rateLimit(`product-interaction:${ip}`, 120, 60_000))) {
    return NextResponse.json({ error: "Too many events." }, { status: 429 });
  }

  try {
    const input = eventSchema.parse(await request.json());
    const session = await getSession();
    if (!isValidDiscoverySessionId(input.sessionId)) {
      return NextResponse.json({ error: "A valid discovery session is required." }, { status: 400 });
    }
    const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
    if (!secret) return NextResponse.json({ error: "Analytics is unavailable." }, { status: 503 });

    const product = await prisma.product.findFirst({
      where: { id: input.productId, isActive: true },
      select: { id: true },
    });
    if (!product) return NextResponse.json({ error: "Product not found." }, { status: 404 });

    const now = new Date();
    const day = startOfUtcInteractionDay(now);
    const identityHash = discoveryIdentityHash(
      session ? { userId: session.userId } : { sessionId: input.sessionId },
      secret,
    );
    const expiresAt = productInteractionExpiry(now, Boolean(session));

    await Promise.all([
      prisma.productInteraction.upsert({
        where: {
          productId_identityHash_eventType_day: {
            productId: product.id,
            identityHash,
            eventType: input.eventType,
            day,
          },
        },
        create: {
          productId: product.id,
          userId: session?.userId,
          identityHash,
          eventType: input.eventType,
          day,
          weight: PRODUCT_INTERACTION_WEIGHTS[input.eventType],
          expiresAt,
          lastSeenAt: now,
        },
        update: { lastSeenAt: now, expiresAt },
      }),
      prisma.productInteraction.deleteMany({ where: { expiresAt: { lt: now } } }),
    ]);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid product interaction." }, { status: 400 });
    }
    console.error("[analytics/product-interaction]", error);
    return NextResponse.json({ error: "Unable to record product interaction." }, { status: 500 });
  }
}
