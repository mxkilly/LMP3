import { after, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateOrderNumber } from "@/lib/utils";
import { getSession } from "@/lib/auth";
import { createOrderAccessToken } from "@/lib/orderAccess";
import { rateLimit, getClientIp, LIMITS } from "@/lib/rateLimit";
import { sendOrderConfirmation, sendAdminOrderAlert } from "@/lib/email";
import { z } from "zod";

const DELIVERY_FEE_DEFAULTS: Record<string, number> = {
  standard: 25,
  express:  50,
  pickup:   0,
};

const GHANA_PHONE_RE = /^(\+233|0)\d[\d\s\-]{7,17}$/;

const checkoutSchema = z.object({
  name:           z.string().min(2).max(120),
  // Empty string → undefined so the field is truly optional
  email: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.string().email("Invalid email address").max(255).optional()
  ),
  phone:          z.string().min(9).max(20).regex(GHANA_PHONE_RE, "Enter a valid Ghana phone number (e.g. 0244 000 000)"),
  address:        z.string().min(5).max(255),
  city:           z.string().max(80).optional(),
  region:         z.string().max(80).optional(),
  deliveryMethod: z.enum(["standard", "express", "pickup"]),
  paymentMethod:  z.enum(["mtn-momo", "telecel-cash", "airtel-money", "card", "cash"]),
  notes:          z.string().max(500).optional(),
  couponCode:     z.string().max(40).optional(),
  items: z
    .array(
      z.object({
        productId: z.string(),
        variantId: z.string().optional(),
        quantity:  z.number().int().positive().max(20),
        size:      z.string().optional(),
        color:     z.string().optional(),
      })
    )
    .min(1, "Cart cannot be empty"),
}).superRefine((data, ctx) => {
  if (data.paymentMethod === "card" && !data.email) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["email"],
      message: "Email is required for card payments.",
    });
  }
});

export async function POST(req: NextRequest) {
  // Rate limit
  const ip = getClientIp(req);
  if (!(await rateLimit(`checkout:${ip}`, LIMITS.checkout.limit, LIMITS.checkout.windowMs))) {
    return NextResponse.json({ error: "Too many requests. Please wait a moment." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const data = checkoutSchema.parse(body);
    if (["mtn-momo", "telecel-cash", "airtel-money"].includes(data.paymentMethod)) {
      return NextResponse.json(
        { error: "Direct mobile-money checkout is not currently available. Choose pay on delivery." },
        { status: 503 }
      );
    }
    if (
      data.paymentMethod === "card" &&
      (process.env.NEXT_PUBLIC_PAYSTACK_ENABLED !== "true" || !process.env.PAYSTACK_SECRET_KEY)
    ) {
      return NextResponse.json(
        { error: "Card payments are not currently available. Choose another payment method." },
        { status: 503 }
      );
    }
    const session = await getSession();
    const orderNumber = generateOrderNumber();
    const accessToken = createOrderAccessToken(orderNumber);

    // Load admin-configured delivery fees (falls back to defaults)
    const feeRows = await prisma.siteSetting.findMany({
      where: { key: { in: ["delivery_standard", "delivery_express", "delivery_pickup"] } },
    });
    const feeMap = Object.fromEntries(feeRows.map((r) => [r.key.replace("delivery_", ""), parseFloat(r.value)]));
    const DELIVERY_FEES: Record<string, number> = {
      standard: isNaN(feeMap.standard) ? DELIVERY_FEE_DEFAULTS.standard : feeMap.standard,
      express:  isNaN(feeMap.express)  ? DELIVERY_FEE_DEFAULTS.express  : feeMap.express,
      pickup:   isNaN(feeMap.pickup)   ? DELIVERY_FEE_DEFAULTS.pickup   : feeMap.pickup,
    };

    // Deduplicate productIds — same product can appear twice (different sizes)
    const uniqueProductIds = [...new Set(data.items.map((i) => i.productId))];

    // Pre-fetch products (outside tx — read-only, avoids long tx)
    const products = await prisma.product.findMany({
      where: { id: { in: uniqueProductIds }, isActive: true },
      include: {
        images:   { orderBy: { position: "asc" }, take: 1 },
        variants: true,
      },
    });

    if (products.length !== uniqueProductIds.length) {
      return NextResponse.json(
        { error: "One or more items in your cart are no longer available." },
        { status: 400 }
      );
    }

    // Stock check per line item
    for (const item of data.items) {
      const product = products.find((p) => p.id === item.productId)!;
      const variant = item.variantId
        ? product.variants.find((v) => v.id === item.variantId)
        : product.variants[0];

      if (!variant) {
        return NextResponse.json(
          { error: `Variant not found for ${product.name}.` },
          { status: 400 }
        );
      }
      if (variant.stock < item.quantity) {
        return NextResponse.json(
          {
            error: `Only ${variant.stock} unit${variant.stock !== 1 ? "s" : ""} of "${product.name}"${variant.size ? ` (${variant.size})` : ""} available.`,
          },
          { status: 400 }
        );
      }
    }

    // Build order items and subtotal from DB prices (server-authoritative)
    let subtotal = 0;
    const orderItems: {
      productId: string;
      name:      string;
      price:     number;
      size:      string | null;
      color:     string | null;
      quantity:  number;
      imageUrl:  string | null;
    }[] = [];

    for (const item of data.items) {
      const product = products.find((p) => p.id === item.productId)!;
      const variant = item.variantId
        ? product.variants.find((v) => v.id === item.variantId)
        : product.variants[0];
      const price = variant?.price ?? product.price;
      subtotal += price * item.quantity;

      orderItems.push({
        productId: product.id,
        name:      product.name,          // snapshot price/name at time of purchase
        price,
        // Variant details are server-authoritative. Do not trust cart labels.
        size:      variant?.size ?? null,
        color:     variant?.color ?? null,
        quantity:  item.quantity,
        imageUrl:  product.images[0]?.url ?? null,
      });
    }

    // ── Atomic transaction: coupon + order creation + stock decrement ──────────
    const order = await prisma.$transaction(async (tx) => {
      let discount = 0;
      let appliedCouponId: string | null = null;

      if (data.couponCode) {
        const coupon = await tx.coupon.findUnique({
          where: { code: data.couponCode.toUpperCase(), isActive: true },
        });

        if (coupon) {
          const now = new Date();
          const notExpired   = !coupon.expiresAt || coupon.expiresAt > now;
          const meetsMinOrder = !coupon.minOrder  || subtotal >= coupon.minOrder;
          const withinMaxUses = !coupon.maxUses   || coupon.usedCount < coupon.maxUses;

          if (notExpired && meetsMinOrder && withinMaxUses) {
            discount = coupon.type === "PERCENTAGE"
              ? Math.min((subtotal * coupon.value) / 100, subtotal)
              : Math.min(coupon.value, subtotal);
            appliedCouponId = coupon.id;
          }
          // Silently ignore invalid/inapplicable coupons — order still proceeds
        }
      }

      const deliveryFee = DELIVERY_FEES[data.deliveryMethod];
      const total = Math.max(0, subtotal - discount) + deliveryFee;

      // Create order (snapshot prices are baked into orderItems)
      const newOrder = await tx.order.create({
        data: {
          orderNumber,
          userId:         session?.userId ?? null,
          name:           data.name,
          email:          data.email    ?? "",                // optional — empty string when not provided
          phone:          data.phone,
          address:        data.address,
          city:           data.city     ?? "",
          region:         data.region   ?? "Greater Accra",
          subtotal,
          discount,
          deliveryFee,
          total,
          paymentMethod:  data.paymentMethod,
          deliveryMethod: data.deliveryMethod,
          couponCode:     data.couponCode ?? null,
          notes:          data.notes ?? null,
          items:          { create: orderItems },
        },
        include: { items: true },
      });

      // Decrement stock per line item — optimistic lock: WHERE stock >= quantity
      // If another concurrent order consumed the stock between pre-check and here,
      // count=0 and we throw to roll back the entire transaction.
      for (const item of data.items) {
        const product = products.find((p) => p.id === item.productId)!;
        const variant = item.variantId
          ? product.variants.find((v) => v.id === item.variantId)
          : product.variants[0];
        if (variant) {
          const updated = await tx.productVariant.updateMany({
            where: { id: variant.id, stock: { gte: item.quantity } },
            data:  { stock: { decrement: item.quantity } },
          });
          if (updated.count === 0) {
            throw new Error(`STOCK_GONE:${product.name}${variant.size ? `:${variant.size}` : ""}`);
          }
        }
      }

      // Increment coupon usage only after successful order creation
      if (appliedCouponId) {
        await tx.coupon.update({
          where: { id: appliedCouponId },
          data:  { usedCount: { increment: 1 } },
        });
      }

      return newOrder;
    });

    // Keep Vercel's function alive for email delivery without delaying the response.
    // Card orders are announced only after Paystack verifies payment.
    if (order.paymentMethod !== "card") {
      after(async () => {
        const emails: Promise<unknown>[] = [sendAdminOrderAlert(order)];
        if (order.email) emails.push(sendOrderConfirmation(order));
        await Promise.allSettled(emails);
      });
    }

    return NextResponse.json(
      { order, accessToken },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      const first = error.errors[0];
      return NextResponse.json(
        { error: first?.message ?? "Invalid checkout data." },
        { status: 400 }
      );
    }
    // Optimistic-lock failure: stock depleted between pre-check and tx
    if (error instanceof Error && error.message.startsWith("STOCK_GONE:")) {
      const item = error.message.replace("STOCK_GONE:", "");
      return NextResponse.json(
        { error: `Sorry, "${item}" just sold out. Please remove it from your cart.` },
        { status: 409 }
      );
    }
    console.error("[checkout]", error);
    return NextResponse.json(
      { error: "Checkout failed. Please try again." },
      { status: 500 }
    );
  }
}
