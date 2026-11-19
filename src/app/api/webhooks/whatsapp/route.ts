import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  buildWhatsAppDeliveryUpdateData,
  parseWhatsAppStatusWebhook,
  verifyWhatsAppWebhookChallenge,
  verifyWhatsAppWebhookSignature,
} from "@/lib/whatsappWebhook";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const verifyToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN?.trim();
  if (!verifyToken) {
    return NextResponse.json({ error: "Webhook verification is not configured" }, { status: 503, headers: NO_STORE_HEADERS });
  }

  const challenge = verifyWhatsAppWebhookChallenge({
    mode: request.nextUrl.searchParams.get("hub.mode"),
    token: request.nextUrl.searchParams.get("hub.verify_token"),
    challenge: request.nextUrl.searchParams.get("hub.challenge"),
  }, verifyToken);
  if (!challenge) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE_HEADERS });
  }
  return new NextResponse(challenge, { status: 200, headers: { ...NO_STORE_HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
}

export async function POST(request: NextRequest) {
  const appSecret = process.env.WHATSAPP_APP_SECRET?.trim();
  if (!appSecret) {
    return NextResponse.json({ error: "Webhook signature verification is not configured" }, { status: 503, headers: NO_STORE_HEADERS });
  }

  const rawBody = await request.text();
  if (rawBody.length > 1_000_000) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413, headers: NO_STORE_HEADERS });
  }
  if (!verifyWhatsAppWebhookSignature(rawBody, request.headers.get("x-hub-signature-256"), appSecret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401, headers: NO_STORE_HEADERS });
  }

  const payload = (() => {
    try { return JSON.parse(rawBody) as unknown; }
    catch { return null; }
  })();
  const parsed = parseWhatsAppStatusWebhook(payload);
  if (!parsed.ok) {
    return NextResponse.json({ error: "Malformed WhatsApp webhook" }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const results = await Promise.all(parsed.events.map((event) => {
    const update = buildWhatsAppDeliveryUpdateData(event);
    return prisma.whatsAppDispatch.updateMany({
      where: {
        providerMessageId: event.providerMessageId,
        deliveryStatusRank: { lt: update.deliveryStatusRank },
        OR: [
          { deliveryStatusAt: null },
          { deliveryStatusAt: { lte: event.occurredAt } },
        ],
      },
      data: update,
    });
  }));
  const processed = results.reduce((total, result) => total + result.count, 0);
  return NextResponse.json({ received: true, processed }, { headers: NO_STORE_HEADERS });
}
