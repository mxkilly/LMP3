import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, rateLimit } from "@/lib/rateLimit";
import { prisma } from "@/lib/prisma";

const visitSchema = z.object({ productId: z.string().cuid().optional() });

function startOfUtcDay() {
  const now = new Date();
  now.setUTCHours(0, 0, 0, 0);
  return now;
}

function headerValue(req: NextRequest, header: string, fallback = "Unknown") {
  const value = req.headers.get(header);
  if (!value) return fallback;
  try {
    return decodeURIComponent(value).replace(/[\u0000-\u001f]/g, "").trim().slice(0, 100) || fallback;
  } catch {
    return fallback;
  }
}

/** Stores daily aggregate reach only; no IP address, account id, or precise address is retained. */
export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await rateLimit(`analytics-visit:${ip}`, 120, 60_000))) {
    return NextResponse.json({ error: "Too many events." }, { status: 429 });
  }

  try {
    const { productId } = visitSchema.parse(await req.json());
    const day = startOfUtcDay();
    const country = headerValue(req, "x-vercel-ip-country");
    const city = headerValue(req, "x-vercel-ip-city");

    const operations: Promise<unknown>[] = [
      prisma.visitorLocation.upsert({
        where: { day_country_city: { day, country, city } },
        create: { day, country, city, count: 1 },
        update: { count: { increment: 1 } },
      }),
    ];

    if (productId) {
      const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
      if (product) {
        operations.push(prisma.productVisit.upsert({
          where: { productId_day_country_city: { productId, day, country, city } },
          create: { productId, day, country, city, count: 1 },
          update: { count: { increment: 1 } },
        }));
      }
    }
    await Promise.all(operations);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "Invalid analytics event." }, { status: 400 });
    console.error("[analytics/visit]", error);
    return NextResponse.json({ error: "Unable to record analytics." }, { status: 500 });
  }
}
