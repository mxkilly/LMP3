import { after, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendOrderConfirmation, sendAdminOrderAlert } from "@/lib/email";
import {
  getPaystackOrderNumber,
  getPaystackReference,
  paystackTransactionMatchesOrder,
  type PaystackTransaction,
  verifyPaystackSignature,
} from "@/lib/paystack";

export async function POST(req: NextRequest) {
  const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;
  if (!PAYSTACK_SECRET) return NextResponse.json({ ok: false }, { status: 503 });

  const body = await req.text();
  const signature = req.headers.get("x-paystack-signature");

  if (!verifyPaystackSignature(body, signature, PAYSTACK_SECRET)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: { event: string; data: PaystackTransaction };
  try { event = JSON.parse(body); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }

  if (event.event === "charge.success") {
    const tx = event.data;
    const reference = getPaystackReference(tx);
    const orderNumber = getPaystackOrderNumber(tx);

    if (orderNumber && reference) {
      const order = await prisma.order.findUnique({
        where: { orderNumber },
        include: { items: { select: { name: true, quantity: true, price: true, size: true } } },
      });

      if (order && paystackTransactionMatchesOrder(tx, order)) {
        const updated = await prisma.order.updateMany({
          where: { id: order.id, paymentStatus: { not: "PAID" } },
          data: { paymentStatus: "PAID", paystackRef: reference, status: "CONFIRMED" },
        });

        if (updated.count === 1) {
          after(async () => {
            await Promise.allSettled([
              sendOrderConfirmation({ ...order, items: order.items }),
              sendAdminOrderAlert(order),
            ]);
          });
        }
      }
    }
  }

  return NextResponse.json({ ok: true });
}
