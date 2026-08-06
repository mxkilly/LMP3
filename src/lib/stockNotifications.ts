import { prisma } from "@/lib/prisma";
import { sendBackInStockEmail } from "@/lib/email";
import { createStockUnsubscribeToken } from "@/lib/subscriptionAccess";
import { getSiteUrl } from "@/lib/siteUrl";

const STALE_CLAIM_MS = 15 * 60 * 1000;

export async function sendVariantBackInStockNotifications(variantId: string): Promise<{
  attempted: number;
  sent: number;
}> {
  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    include: { product: { select: { name: true, slug: true, isActive: true } } },
  });
  if (!variant || !variant.isActive || !variant.product.isActive || variant.stock <= 0) {
    return { attempted: 0, sent: 0 };
  }

  const staleBefore = new Date(Date.now() - STALE_CLAIM_MS);
  const subscribers = await prisma.stockNotification.findMany({
    where: {
      productId: variant.productId,
      variantId,
      sentAt: null,
      unsubscribedAt: null,
      OR: [{ processingAt: null }, { processingAt: { lt: staleBefore } }],
    },
  });
  if (!subscribers.length) return { attempted: 0, sent: 0 };

  const siteUrl = getSiteUrl();
  const productUrl = `${siteUrl}/product/${variant.product.slug}`;
  let attempted = 0;
  let sent = 0;

  for (const subscriber of subscribers) {
    const claimTime = new Date();
    const claimed = await prisma.stockNotification.updateMany({
      where: {
        id: subscriber.id,
        sentAt: null,
        unsubscribedAt: null,
        OR: [{ processingAt: null }, { processingAt: { lt: staleBefore } }],
      },
      data: { processingAt: claimTime },
    });
    if (claimed.count !== 1) continue;
    attempted += 1;

    const delivered = await sendBackInStockEmail({
      to: subscriber.email,
      productName: variant.product.name,
      productUrl,
      size: subscriber.size || variant.size,
      unsubscribeUrl: `${siteUrl}/api/stock-notify/unsubscribe?token=${encodeURIComponent(createStockUnsubscribeToken({
        email: subscriber.email,
        productId: subscriber.productId,
        variantId: subscriber.variantId,
      }))}`,
    });

    if (delivered) {
      sent += 1;
      await prisma.stockNotification.updateMany({
        where: { id: subscriber.id, processingAt: claimTime },
        data: { sentAt: new Date(), processingAt: null },
      });
    } else {
      await prisma.stockNotification.updateMany({
        where: { id: subscriber.id, processingAt: claimTime, sentAt: null },
        data: { processingAt: null },
      });
    }
  }

  return { attempted, sent };
}
