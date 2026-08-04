import { after, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendOrderConfirmation, sendAdminOrderAlert } from "@/lib/email";
import { getClientIp, LIMITS, rateLimit } from "@/lib/rateLimit";
import {
  getPaystackOrderNumber,
  getPaystackReference,
  paystackTransactionMatchesOrder,
  type PaystackTransaction,
} from "@/lib/paystack";

const referenceSchema = z.string().regex(/^LAMPSI-[a-f0-9]{32}$/i);

export async function GET(req: NextRequest) {
  const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;
  if (!PAYSTACK_SECRET) {
    return NextResponse.json({ error: "Paystack not configured" }, { status: 503 });
  }

  const ip = getClientIp(req);
  if (!(await rateLimit(`paystack-verify:${ip}`, LIMITS.paymentVerify.limit, LIMITS.paymentVerify.windowMs))) {
    return NextResponse.json({ error: "Too many verification attempts" }, { status: 429 });
  }

  const reference = req.nextUrl.searchParams.get("reference");
  const parsedReference = referenceSchema.safeParse(reference);
  if (!parsedReference.success) {
    return NextResponse.json({ error: "Invalid reference" }, { status: 400 });
  }

  let res: Response;
  try {
    res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(parsedReference.data)}`,
      {
        headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` },
        signal: AbortSignal.timeout(10_000),
      }
    );
  } catch (error) {
    console.error("[paystack/verify] request failed", error);
    return NextResponse.json({ error: "Payment service is temporarily unavailable" }, { status: 502 });
  }

  const data = await res.json().catch(() => null);

  if (!res.ok || !data?.status || !data.data) {
    return NextResponse.json({ error: "Verification failed" }, { status: 502 });
  }

  const tx = data.data as PaystackTransaction;
  if (tx.status !== "success") {
    return NextResponse.json({ verified: false, status: tx.status });
  }

  const orderNumber = getPaystackOrderNumber(tx);
  const verifiedReference = getPaystackReference(tx);
  if (!orderNumber || verifiedReference !== parsedReference.data) {
    return NextResponse.json({ verified: false, error: "Payment details do not match an order" }, { status: 400 });
  }

  const order = await prisma.order.findUnique({
    where: { orderNumber },
    include: { items: { select: { name: true, quantity: true, price: true, size: true } } },
  });

  if (!order || !paystackTransactionMatchesOrder(tx, order)) {
    return NextResponse.json({ verified: false, error: "Payment amount or currency does not match the order" }, { status: 400 });
  }

  const updated = await prisma.order.updateMany({
    where: { id: order.id, paymentStatus: { not: "PAID" } },
    data: {
      paymentStatus: "PAID",
      paystackRef: parsedReference.data,
      status: "CONFIRMED",
    },
  });

  if (updated.count === 1) {
    after(async () => {
      await Promise.allSettled([
        sendOrderConfirmation({ ...order, items: order.items }),
        sendAdminOrderAlert(order),
      ]);
    });
  }

  return NextResponse.json({
    verified: true,
    status: tx.status,
    amount: (tx.amount as number) / 100,
    currency: tx.currency as string,
    reference: parsedReference.data,
    orderNumber,
  });
}
