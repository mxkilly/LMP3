import { after, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canCustomerRequestCancellation, canCustomerRequestReturn } from "@/lib/commerceRules";
import { sendOrderRequestAcknowledgement } from "@/lib/email";
import { getClientIp, LIMITS, rateLimit } from "@/lib/rateLimit";

const requestSchema = z.object({
  type: z.enum(["CANCELLATION", "RETURN"]),
  reason: z.string().trim().min(3).max(200),
  details: z.string().trim().max(1500).optional().default(""),
});

export async function POST(request: NextRequest, { params }: { params: Promise<{ orderNumber: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ip = getClientIp(request);
  if (!(await rateLimit(`order-request:${session.userId}:${ip}`, LIMITS.write.limit, LIMITS.write.windowMs))) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  const parsed = requestSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0]?.message || "Invalid request" }, { status: 400 });

  const { orderNumber } = await params;
  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { email: true } });
  if (!user) return NextResponse.json({ error: "Account not found" }, { status: 404 });

  const order = await prisma.order.findFirst({
    where: { orderNumber, OR: [{ userId: session.userId }, { email: user.email }] },
    include: { requests: { where: { status: "PENDING" } } },
  });
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  const eligible = parsed.data.type === "CANCELLATION"
    ? canCustomerRequestCancellation(order.status)
    : canCustomerRequestReturn(order.status);
  if (!eligible) {
    return NextResponse.json({ error: parsed.data.type === "CANCELLATION" ? "This order can no longer be cancelled online." : "Returns can be requested only after delivery." }, { status: 409 });
  }
  if (order.requests.some((entry) => entry.type === parsed.data.type)) {
    return NextResponse.json({ error: `A pending ${parsed.data.type.toLowerCase()} request already exists.` }, { status: 409 });
  }

  try {
    const created = await prisma.orderRequest.create({
      data: { orderId: order.id, type: parsed.data.type, reason: parsed.data.reason, details: parsed.data.details || null },
    });
    after(async () => {
      await sendOrderRequestAcknowledgement({ email: order.email, name: order.name, orderNumber: order.orderNumber, type: parsed.data.type });
    });
    return NextResponse.json({ request: created }, { status: 201 });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return NextResponse.json({ error: `A pending ${parsed.data.type.toLowerCase()} request already exists.` }, { status: 409 });
    }
    console.error("[account/order-request]", error);
    return NextResponse.json({ error: "Unable to submit request." }, { status: 500 });
  }
}
