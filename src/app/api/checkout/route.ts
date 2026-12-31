import { after, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateOrderNumber } from "@/lib/utils";
import { orderSize } from "@/lib/productVariants";
import { getSession } from "@/lib/auth";
import { createOrderAccessToken } from "@/lib/orderAccess";
import { rateLimit, getClientIp, LIMITS } from "@/lib/rateLimit";
import { sendOrderConfirmation, sendAdminOrderAlert } from "@/lib/email";
import { calculateDeliveryFee, calculateDiscount, roundMoney } from "@/lib/commerceRules";
import { getSettingMap } from "@/lib/siteSettings.server";
import { settingNumber } from "@/lib/publicSettings";
import { dispatchOrderWhatsAppEvent } from "@/lib/whatsapp";
import { recordCompletedAiOrderAttribution, resolveAiCartAttributionWithinDeadline } from "@/lib/ai/attribution.server";
import { z } from "zod";
import { boundedCheckoutItems, MAX_CHECKOUT_LINES } from "@/lib/checkoutInput";
import { parseBoundedJsonRequest } from "@/lib/boundedJson";

const MAX_CHECKOUT_BODY_BYTES = 64 * 1024;

const DELIVERY_FEE_DEFAULTS = {
  delivery_standard: 25,
  delivery_express: 50,
  delivery_pickup: 0,
  free_delivery_threshold: 300,
};

const GHANA_PHONE_RE = /^(\+233|0)\d[\d\s\-]{7,17}$/;

const checkoutSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z.preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
      z.string().email("Invalid email address").max(255).optional()
    ),
    phone: z
      .string()
      .trim()
      .min(9)
      .max(20)
      .regex(GHANA_PHONE_RE, "Enter a valid Ghana phone number (e.g. 0244 000 000)"),
    whatsappUpdatesOptIn: z.boolean().optional().default(false),
    address: z.string().trim().min(5).max(255),
    city: z.string().trim().max(80).optional(),
    region: z.string().trim().max(80).optional(),
    deliveryMethod: z.enum(["standard", "express", "pickup"]),
    paymentMethod: z.literal("cash"),
    notes: z.string().trim().max(500).optional(),
    couponCode: z.string().trim().max(40).optional(),
    giftCardCode: z.string().trim().max(80).optional(),
    items: boundedCheckoutItems(
      z.object({
          productId: z.string(),
          variantId: z.string().optional(),
          quantity: z.number().int().positive().max(20),
          size: z.string().optional(),
          color: z.string().optional(),
          // Attribution is parsed independently and can never invalidate commerce.
          aiConversationId: z.unknown().optional(),
          aiAttributionSource: z.unknown().optional(),
        }),
    ),
  });

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await rateLimit(`checkout:${ip}`, LIMITS.checkout.limit, LIMITS.checkout.windowMs))) {
    return NextResponse.json({ error: "Too many requests. Please wait a moment." }, { status: 429 });
  }

  try {
    const parsedRequest = await parseBoundedJsonRequest(req, checkoutSchema, {
      maxBytes: MAX_CHECKOUT_BODY_BYTES,
      arrayLimits: [{ path: ["items"], maxItems: MAX_CHECKOUT_LINES }],
    });
    if (!parsedRequest.ok) {
      if (parsedRequest.kind === "TOO_LARGE") {
        return NextResponse.json({ error: "Checkout data is too large." }, { status: 413 });
      }
      const error = parsedRequest.kind === "INVALID_INPUT"
        ? parsedRequest.error.errors[0]?.message
        : undefined;
      return NextResponse.json({ error: error ?? "Invalid checkout data." }, { status: 400 });
    }
    const data = parsedRequest.data;

    const [session, settingMap, aiAttribution] = await Promise.all([
      getSession(),
      getSettingMap(Object.keys(DELIVERY_FEE_DEFAULTS)),
      resolveAiCartAttributionWithinDeadline(req, data.items),
    ]);

    const deliverySettings = {
      standardFee: settingNumber(settingMap.delivery_standard, DELIVERY_FEE_DEFAULTS.delivery_standard, { min: 0 }),
      expressFee: settingNumber(settingMap.delivery_express, DELIVERY_FEE_DEFAULTS.delivery_express, { min: 0 }),
      pickupFee: settingNumber(settingMap.delivery_pickup, DELIVERY_FEE_DEFAULTS.delivery_pickup, { min: 0 }),
      freeDeliveryThreshold: settingNumber(
        settingMap.free_delivery_threshold,
        DELIVERY_FEE_DEFAULTS.free_delivery_threshold,
        { min: 0 }
      ),
    };

    const orderNumber = generateOrderNumber();
    const accessToken = createOrderAccessToken(orderNumber);
    const uniqueProductIds = [...new Set(data.items.map((item) => item.productId))];

    const products = await prisma.product.findMany({
      where: { id: { in: uniqueProductIds }, isActive: true },
      include: {
        images: { orderBy: { position: "asc" }, take: 1 },
        variants: { where: { isActive: true } },
      },
    });

    if (products.length !== uniqueProductIds.length) {
      return NextResponse.json(
        { error: "One or more items in your cart are no longer available." },
        { status: 400 }
      );
    }

    const selectedItems = data.items.map((item) => {
      const product = products.find((candidate) => candidate.id === item.productId)!;
      const variant = item.variantId
        ? product.variants.find((candidate) => candidate.id === item.variantId)
        : product.variants.length === 1
          ? product.variants[0]
          : undefined;

      if (!variant) {
        throw new Error(`VARIANT_REQUIRED:${product.name}`);
      }
      const size = orderSize(variant.size, item.size);
      if (size === undefined) throw new Error(`VARIANT_REQUIRED:${product.name}`);
      if (variant.stock < item.quantity) {
        throw new Error(
          `STOCK_SHORT:${product.name}:${size ?? ""}:${variant.stock}`
        );
      }

      const unitPrice = roundMoney(Number(variant.price ?? product.price));
      return {
        request: item,
        size,
        product,
        variant,
        unitPrice,
        lineTotal: roundMoney(unitPrice * item.quantity),
      };
    });

    const subtotal = roundMoney(
      selectedItems.reduce((sum, item) => sum + item.lineTotal, 0)
    );

    const order = await prisma.$transaction(async (tx) => {
      let discount = 0;
      let appliedCouponCode: string | null = null;

      if (data.couponCode) {
        const code = data.couponCode.toUpperCase();
        const coupon = await tx.coupon.findUnique({ where: { code } });
        if (!coupon || !coupon.isActive) throw new Error("COUPON_INVALID");
        if (coupon.expiresAt && coupon.expiresAt <= new Date()) throw new Error("COUPON_EXPIRED");
        if (coupon.minOrder && subtotal < Number(coupon.minOrder)) throw new Error("COUPON_MINIMUM");

        if (coupon.maxUses !== null) {
          const claimed = await tx.coupon.updateMany({
            where: { id: coupon.id, usedCount: { lt: coupon.maxUses } },
            data: { usedCount: { increment: 1 } },
          });
          if (claimed.count !== 1) throw new Error("COUPON_LIMIT");
        } else {
          await tx.coupon.update({
            where: { id: coupon.id },
            data: { usedCount: { increment: 1 } },
          });
        }

        discount = calculateDiscount({
          type: coupon.type,
          value: Number(coupon.value),
          subtotal,
        });
        appliedCouponCode = coupon.code;
      }

      const deliveryFee = calculateDeliveryFee({
        subtotal,
        deliveryMethod: data.deliveryMethod,
        ...deliverySettings,
      });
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
          data: {
            balance: { decrement: giftCardAmount },
            redeemedBy: data.email || data.phone,
          },
        });
        if (claimed.count !== 1) throw new Error("GIFT_CARD_CHANGED");

        const updatedCard = await tx.giftCard.findUniqueOrThrow({ where: { id: giftCard.id } });
        giftCardId = giftCard.id;
        giftCardCode = giftCard.code;
        giftCardBalanceAfter = roundMoney(Number(updatedCard.balance));
      }

      const total = roundMoney(Math.max(0, beforeGiftCard - giftCardAmount));
      const paymentStatus = total === 0 ? "PAID" : "PENDING";

      const newOrder = await tx.order.create({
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
          paymentStatus,
          deliveryMethod: data.deliveryMethod,
          couponCode: appliedCouponCode,
          giftCardCode,
          giftCardAmount,
          notes: data.notes ?? null,
          items: {
            create: selectedItems.map(({ product, variant, request, unitPrice, size }) => ({
              productId: product.id,
              variantId: variant.id,
              name: product.name,
              price: unitPrice,
              size,
              color: variant.color ?? null,
              quantity: request.quantity,
              imageUrl: product.images[0]?.url ?? null,
            })),
          },
          statusEvents: {
            create: {
              fromStatus: null,
              toStatus: "PENDING",
              paymentStatus,
              actor: "CUSTOMER",
              note: "Order placed",
            },
          },
        },
        include: { items: true },
      });

      for (const { product, variant, request } of selectedItems) {
        const updated = await tx.productVariant.updateMany({
          where: { id: variant.id, stock: { gte: request.quantity } },
          data: { stock: { decrement: request.quantity } },
        });
        if (updated.count === 0) {
          throw new Error(`STOCK_GONE:${product.name}:${variant.size ?? ""}`);
        }
      }

      if (giftCardId && giftCardAmount > 0) {
        await tx.giftCardTransaction.create({
          data: {
            giftCardId,
            orderId: newOrder.id,
            type: "REDEMPTION",
            amount: giftCardAmount,
            balanceAfter: giftCardBalanceAfter,
            note: `Applied to ${orderNumber}`,
          },
        });
      }

      return newOrder;
    });

    after(async () => {
      const notificationTasks: Promise<unknown>[] = [sendAdminOrderAlert(order)];
      if (order.email) notificationTasks.push(sendOrderConfirmation(order));
      notificationTasks.push(dispatchOrderWhatsAppEvent(order, "ORDER_PLACED"));
      if (order.paymentStatus === "PAID") notificationTasks.push(dispatchOrderWhatsAppEvent(order, "PAYMENT_CONFIRMED"));
      if (aiAttribution.attributions.length) {
        notificationTasks.push(recordCompletedAiOrderAttribution({ orderId: order.id, resolved: aiAttribution }));
      }
      await Promise.allSettled(notificationTasks);
    });

    return NextResponse.json({ order, accessToken }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.errors[0]?.message ?? "Invalid checkout data." },
        { status: 400 }
      );
    }

    if (error instanceof Error) {
      const [code, name, size, available] = error.message.split(":");
      if (code === "VARIANT_REQUIRED") {
        return NextResponse.json(
          { error: `Choose a size or colour for "${name}" before checking out.` },
          { status: 400 }
        );
      }
      if (code === "STOCK_SHORT") {
        return NextResponse.json(
          { error: `Only ${available} unit(s) of "${name}"${size ? ` (${size})` : ""} are available.` },
          { status: 400 }
        );
      }
      if (code === "STOCK_GONE") {
        return NextResponse.json(
          { error: `Sorry, "${name}"${size ? ` (${size})` : ""} just sold out. Update your cart and try again.` },
          { status: 409 }
        );
      }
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
      if (commerceErrors[error.message]) {
        return NextResponse.json({ error: commerceErrors[error.message] }, { status: 400 });
      }
    }

    console.error("[checkout]", error);
    return NextResponse.json(
      { error: "Checkout failed. Please try again." },
      { status: 500 }
    );
  }
}
