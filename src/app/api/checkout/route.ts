import { createHash } from "crypto";
import { after, NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateOrderNumber } from "@/lib/utils";
import { getSession } from "@/lib/auth";
import { createOrderAccessToken } from "@/lib/orderAccess";
import { rateLimit, getClientIp, LIMITS } from "@/lib/rateLimit";
import { sendOrderConfirmation, sendAdminOrderAlert } from "@/lib/email";
import { calculateDeliveryFee, calculateDiscount, roundMoney } from "@/lib/commerceRules";
import { getSettingMap } from "@/lib/siteSettings.server";
import { settingNumber } from "@/lib/publicSettings";
import {
  generatePaystackReference,
  getReservationTtlMinutes,
  isPaystackEnabled,
} from "@/lib/paystack";
import { processPaymentOutbox, toMinorUnits } from "@/lib/paymentLifecycle";
import { getPaymentMethodAvailability } from "@/lib/paymentMethods.server";

const DELIVERY_FEE_DEFAULTS = {
  delivery_standard: 25,
  delivery_express: 50,
  delivery_pickup: 0,
  free_delivery_threshold: 300,
};
const GHANA_PHONE_RE = /^(\+233|0)\d[\d\s\-]{7,17}$/;

const checkoutSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().email("Invalid email address").max(255).optional()
  ),
  phone: z.string().trim().min(9).max(20).regex(GHANA_PHONE_RE, "Enter a valid Ghana phone number (e.g. 0244 000 000)"),
  whatsappUpdatesOptIn: z.boolean().optional().default(false),
  address: z.string().trim().min(5).max(255),
  city: z.string().trim().max(80).optional(),
  region: z.string().trim().max(80).optional(),
  deliveryMethod: z.enum(["standard", "express", "pickup"]),
  paymentMethod: z.enum(["cash", "paystack"]),
  checkoutIdempotencyKey: z.string().trim().min(16).max(128).optional(),
  notes: z.string().trim().max(500).optional(),
  couponCode: z.string().trim().max(40).optional(),
  giftCardCode: z.string().trim().max(80).optional(),
  items: z.array(z.object({
    productId: z.string(),
    variantId: z.string().optional(),
    quantity: z.number().int().positive().max(20),
    size: z.string().optional(),
    color: z.string().optional(),
  })).min(1, "Cart cannot be empty").max(100),
});

type CheckoutData = z.infer<typeof checkoutSchema>;

function checkoutFingerprint(data: CheckoutData): string {
  const canonical = {
    ...data,
    couponCode: data.couponCode?.toUpperCase() || null,
    giftCardCode: data.giftCardCode?.toUpperCase().replace(/\s+/g, "") || null,
    items: [...data.items]
      .map((item) => ({ ...item, size: item.size ?? null, color: item.color ?? null }))
      .sort((a, b) => `${a.productId}:${a.variantId ?? ""}`.localeCompare(`${b.productId}:${b.variantId ?? ""}`)),
  };
  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
}

async function existingOnlineCheckout(key: string, fingerprint: string) {
  const order = await prisma.order.findUnique({
    where: { checkoutIdempotencyKey: key },
    include: { items: true, paymentAttempts: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (!order) return null;
  if (order.checkoutFingerprint !== fingerprint) throw new Error("IDEMPOTENCY_MISMATCH");
  const attempt = order.paymentAttempts[0] ?? null;
  return {
    order,
    accessToken: createOrderAccessToken(order.orderNumber),
    payment: attempt ? {
      required: true,
      attemptId: attempt.id,
      reference: attempt.reference,
      expiresAt: attempt.expiresAt,
    } : { required: false },
  };
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await rateLimit(`checkout:${ip}`, LIMITS.checkout.limit, LIMITS.checkout.windowMs))) {
    return NextResponse.json({ error: "Too many requests. Please wait a moment." }, { status: 429 });
  }

  let onlineIdempotency: { key: string; fingerprint: string } | null = null;
  try {
    const data = checkoutSchema.parse(await req.json());
    const online = data.paymentMethod === "paystack";
    const paymentMethods = await getPaymentMethodAvailability();
    if (!paymentMethods.anyAvailable) {
      return NextResponse.json({ error: "No payment methods are currently available. Please contact the store." }, { status: 503 });
    }
    if (!online && !paymentMethods.payOnDelivery) {
      return NextResponse.json({ error: "Pay on Delivery is currently unavailable." }, { status: 409 });
    }
    if (online && (!isPaystackEnabled() || !paymentMethods.onlinePayment)) {
      return NextResponse.json({ error: "Secure online payment is currently unavailable." }, { status: 503 });
    }
    if (online && !data.email) {
      return NextResponse.json({ error: "Email is required for Card or Mobile Money payment." }, { status: 400 });
    }
    if (online && !data.checkoutIdempotencyKey) {
      return NextResponse.json({ error: "A checkout idempotency key is required for online payment." }, { status: 400 });
    }

    const fingerprint = checkoutFingerprint(data);
    if (online) {
      onlineIdempotency = { key: data.checkoutIdempotencyKey!, fingerprint };
      const existing = await existingOnlineCheckout(data.checkoutIdempotencyKey!, fingerprint);
      if (existing) return NextResponse.json(existing);
    }

    const [session, settingMap] = await Promise.all([
      getSession(),
      getSettingMap(Object.keys(DELIVERY_FEE_DEFAULTS)),
    ]);
    const deliverySettings = {
      standardFee: settingNumber(settingMap.delivery_standard, DELIVERY_FEE_DEFAULTS.delivery_standard, { min: 0 }),
      expressFee: settingNumber(settingMap.delivery_express, DELIVERY_FEE_DEFAULTS.delivery_express, { min: 0 }),
      pickupFee: settingNumber(settingMap.delivery_pickup, DELIVERY_FEE_DEFAULTS.delivery_pickup, { min: 0 }),
      freeDeliveryThreshold: settingNumber(settingMap.free_delivery_threshold, DELIVERY_FEE_DEFAULTS.free_delivery_threshold, { min: 0 }),
    };
    const orderNumber = generateOrderNumber();
    const expiresAt = new Date(Date.now() + getReservationTtlMinutes() * 60_000);

    const result = await prisma.$transaction(async (tx) => {
      if (online) {
        const duplicate = await tx.order.findUnique({ where: { checkoutIdempotencyKey: data.checkoutIdempotencyKey! } });
        if (duplicate) throw new Error("IDEMPOTENCY_RACE");
      }

      const uniqueProductIds = [...new Set(data.items.map((item) => item.productId))];
      const products = await tx.product.findMany({
        where: { id: { in: uniqueProductIds }, isActive: true },
        include: { images: { orderBy: { position: "asc" }, take: 1 }, variants: { where: { isActive: true } } },
      });
      if (products.length !== uniqueProductIds.length) throw new Error("PRODUCT_UNAVAILABLE");
      const productsById = new Map(products.map((product) => [product.id, product]));

      const byVariant = new Map<string, {
        product: typeof products[number];
        variant: typeof products[number]["variants"][number];
        quantity: number;
        unitPrice: number;
      }>();
      for (const item of data.items) {
        const product = productsById.get(item.productId)!;
        const variant = item.variantId
          ? product.variants.find((candidate) => candidate.id === item.variantId)
          : product.variants.length === 1 ? product.variants[0] : undefined;
        if (!variant) throw new Error(`VARIANT_REQUIRED:${product.name}`);
        const current = byVariant.get(variant.id);
        const quantity = (current?.quantity ?? 0) + item.quantity;
        if (quantity > 20) throw new Error(`QUANTITY_LIMIT:${product.name}`);
        byVariant.set(variant.id, {
          product,
          variant,
          quantity,
          unitPrice: roundMoney(Number(variant.price ?? product.price)),
        });
      }
      const selectedItems = [...byVariant.values()];
      const subtotal = roundMoney(selectedItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0));

      let discount = 0;
      let couponId: string | null = null;
      let appliedCouponCode: string | null = null;
      if (data.couponCode) {
        const coupon = await tx.coupon.findUnique({ where: { code: data.couponCode.toUpperCase() } });
        if (!coupon || !coupon.isActive) throw new Error("COUPON_INVALID");
        if (coupon.expiresAt && coupon.expiresAt <= new Date()) throw new Error("COUPON_EXPIRED");
        if (coupon.minOrder && subtotal < Number(coupon.minOrder)) throw new Error("COUPON_MINIMUM");
        const claimed = coupon.maxUses === null
          ? await tx.coupon.updateMany({ where: { id: coupon.id, isActive: true }, data: { usedCount: { increment: 1 } } })
          : await tx.coupon.updateMany({
              where: { id: coupon.id, isActive: true, usedCount: { lt: coupon.maxUses } },
              data: { usedCount: { increment: 1 } },
            });
        if (claimed.count !== 1) throw new Error("COUPON_LIMIT");
        discount = calculateDiscount({ type: coupon.type, value: Number(coupon.value), subtotal });
        couponId = coupon.id;
        appliedCouponCode = coupon.code;
      }

      const deliveryFee = calculateDeliveryFee({ subtotal, deliveryMethod: data.deliveryMethod, ...deliverySettings });
      const beforeGiftCard = roundMoney(Math.max(0, subtotal - discount) + deliveryFee);
      let giftCardId: string | null = null;
      let giftCardCode: string | null = null;
      let giftCardAmount = 0;
      let giftCardBalanceAfter = 0;
      if (data.giftCardCode) {
        const code = data.giftCardCode.toUpperCase().replace(/\s+/g, "");
        const giftCard = await tx.giftCard.findUnique({ where: { code } });
        if (!giftCard || !giftCard.isActive) throw new Error("GIFT_CARD_INVALID");
        if (giftCard.expiresAt && giftCard.expiresAt <= new Date()) throw new Error("GIFT_CARD_EXPIRED");
        const balance = roundMoney(Number(giftCard.balance));
        if (balance <= 0) throw new Error("GIFT_CARD_EMPTY");
        giftCardAmount = roundMoney(Math.min(balance, beforeGiftCard));
        const claimed = await tx.giftCard.updateMany({
          where: { id: giftCard.id, isActive: true, balance: { gte: giftCardAmount } },
          data: { balance: { decrement: giftCardAmount }, redeemedBy: data.email || data.phone },
        });
        if (claimed.count !== 1) throw new Error("GIFT_CARD_CHANGED");
        const updatedCard = await tx.giftCard.findUniqueOrThrow({ where: { id: giftCard.id } });
        giftCardId = giftCard.id;
        giftCardCode = giftCard.code;
        giftCardBalanceAfter = roundMoney(Number(updatedCard.balance));
      }

      const total = roundMoney(Math.max(0, beforeGiftCard - giftCardAmount));
      const locallyPaid = total === 0;
      const order = await tx.order.create({
        data: {
          orderNumber,
          userId: session?.userId ?? null,
          name: data.name,
          email: data.email ?? "",
          phone: data.phone,
          whatsappUpdatesOptIn: data.whatsappUpdatesOptIn,
          address: data.address,
          city: data.city ?? "",
          region: data.region ?? "Greater Accra",
          subtotal,
          discount,
          deliveryFee,
          total,
          paymentMethod: data.paymentMethod,
          paymentStatus: locallyPaid ? "PAID" : "PENDING",
          paymentConfirmedAt: locallyPaid ? new Date() : null,
          checkoutIdempotencyKey: online ? data.checkoutIdempotencyKey : null,
          checkoutFingerprint: online ? fingerprint : null,
          deliveryMethod: data.deliveryMethod,
          couponCode: appliedCouponCode,
          giftCardCode,
          giftCardAmount,
          notes: data.notes ?? null,
          items: { create: selectedItems.map(({ product, variant, quantity, unitPrice }) => ({
            productId: product.id,
            variantId: variant.id,
            name: product.name,
            price: unitPrice,
            size: variant.size ?? null,
            color: variant.color ?? null,
            quantity,
            imageUrl: product.images[0]?.url ?? null,
          })) },
          statusEvents: { create: {
            fromStatus: null,
            toStatus: "PENDING",
            paymentStatus: locallyPaid ? "PAID" : "PENDING",
            actor: "CUSTOMER",
            note: online ? "Online checkout reserved" : "Order placed",
          } },
        },
        include: { items: true },
      });

      const stockClaims = await Promise.all(selectedItems.map(({ product, variant, quantity }) =>
        tx.productVariant.updateMany({
          where: { id: variant.id, isActive: true, stock: { gte: quantity } },
          data: { stock: { decrement: quantity } },
        }).then((result) => ({ result, product, variant }))
      ));
      const failedStockClaim = stockClaims.find(({ result: claim }) => claim.count !== 1);
      if (failedStockClaim) throw new Error(`STOCK_GONE:${failedStockClaim.product.name}:${failedStockClaim.variant.size ?? ""}`);

      let payment: { required: boolean; attemptId?: string; reference?: string; expiresAt?: Date } = { required: false };
      if (online) {
        const reservation = await tx.inventoryReservation.create({
          data: {
            orderId: order.id,
            status: locallyPaid ? "CONSUMED" : "ACTIVE",
            expiresAt,
            consumedAt: locallyPaid ? new Date() : null,
            items: { create: selectedItems.map(({ variant, quantity }) => ({ variantId: variant.id, quantity })) },
          },
        });
        if (couponId) {
          await tx.couponClaim.create({
            data: { couponId, orderId: order.id, reservationId: reservation.id, status: locallyPaid ? "CONSUMED" : "RESERVED", discountAmount: discount, consumedAt: locallyPaid ? new Date() : null },
          });
        }
        if (giftCardId && giftCardAmount > 0) {
          await tx.giftCardClaim.create({
            data: { giftCardId, orderId: order.id, reservationId: reservation.id, status: locallyPaid ? "CONSUMED" : "RESERVED", amount: giftCardAmount, consumedAt: locallyPaid ? new Date() : null },
          });
        }
        if (!locallyPaid) {
          const attempt = await tx.paymentAttempt.create({
            data: {
              orderId: order.id,
              reservationId: reservation.id,
              reference: generatePaystackReference(),
              idempotencyKey: data.checkoutIdempotencyKey!,
              expectedAmountMinor: toMinorUnits(total),
              currency: "GHS",
              expiresAt,
            },
          });
          payment = { required: true, attemptId: attempt.id, reference: attempt.reference, expiresAt };
        } else {
          await tx.outboxEvent.create({
            data: { orderId: order.id, type: "ONLINE_PAYMENT_CONFIRMATION", dedupeKey: `online-payment-confirmed:${order.id}` },
          });
        }
      }

      if (giftCardId && giftCardAmount > 0) {
        await tx.giftCardTransaction.create({
          data: {
            giftCardId,
            orderId: order.id,
            type: online && !locallyPaid ? "RESERVATION" : "REDEMPTION",
            amount: giftCardAmount,
            balanceAfter: giftCardBalanceAfter,
            note: `${online && !locallyPaid ? "Reserved for" : "Applied to"} ${orderNumber}`,
          },
        });
      }
      return { order, payment };
    });

    const accessToken = createOrderAccessToken(result.order.orderNumber);
    after(async () => {
      if (online) {
        if (!result.payment.required) await processPaymentOutbox();
        return;
      }
      const tasks: Promise<unknown>[] = [sendAdminOrderAlert(result.order)];
      if (result.order.email) tasks.push(sendOrderConfirmation(result.order));
      await Promise.allSettled(tasks);
    });
    return NextResponse.json({ ...result, accessToken }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0]?.message ?? "Invalid checkout data." }, { status: 400 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" && onlineIdempotency) {
      const existing = await existingOnlineCheckout(onlineIdempotency.key, onlineIdempotency.fingerprint);
      if (existing) return NextResponse.json(existing);
      return NextResponse.json({ error: "This checkout request is already being processed. Please retry." }, { status: 409 });
    }
    if (error instanceof Error) {
      if (error.message === "IDEMPOTENCY_RACE") {
        if (onlineIdempotency) {
          const existing = await existingOnlineCheckout(onlineIdempotency.key, onlineIdempotency.fingerprint);
          if (existing) return NextResponse.json(existing);
        }
        return NextResponse.json({ error: "This checkout request is already being processed. Please retry." }, { status: 409 });
      }
      if (error.message === "IDEMPOTENCY_MISMATCH") {
        return NextResponse.json({ error: "That idempotency key was already used for different checkout details." }, { status: 409 });
      }
      const [code, name, size] = error.message.split(":");
      if (code === "PRODUCT_UNAVAILABLE") return NextResponse.json({ error: "One or more items in your cart are no longer available." }, { status: 400 });
      if (code === "VARIANT_REQUIRED") return NextResponse.json({ error: `Choose a size or colour for "${name}" before checking out.` }, { status: 400 });
      if (code === "QUANTITY_LIMIT") return NextResponse.json({ error: `The requested quantity for "${name}" is too large.` }, { status: 400 });
      if (code === "STOCK_GONE") return NextResponse.json({ error: `Sorry, "${name}"${size ? ` (${size})` : ""} just sold out. Update your cart and try again.` }, { status: 409 });
      const commerceErrors: Record<string, string> = {
        COUPON_INVALID: "That coupon code is not valid.",
        COUPON_EXPIRED: "That coupon has expired.",
        COUPON_MINIMUM: "Your cart does not meet the coupon's minimum order amount.",
        COUPON_LIMIT: "That coupon has reached its usage limit.",
        GIFT_CARD_INVALID: "That gift card code is not valid.",
        GIFT_CARD_EXPIRED: "That gift card has expired.",
        GIFT_CARD_EMPTY: "That gift card has no remaining balance.",
        GIFT_CARD_CHANGED: "The gift card balance changed. Please try again.",
      };
      if (commerceErrors[error.message]) return NextResponse.json({ error: commerceErrors[error.message] }, { status: 400 });
    }
    console.error("[checkout]", error);
    return NextResponse.json({ error: "Checkout failed. Please try again." }, { status: 500 });
  }
}
