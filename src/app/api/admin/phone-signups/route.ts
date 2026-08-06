import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { sendWhatsAppDropAlert, isWhatsAppDropConfigured } from "@/lib/whatsapp";
import { z } from "zod";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const signups = await prisma.phoneSignup.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ signups, configured: isWhatsAppDropConfigured() });
}

const campaignSchema = z.object({
  headline: z.string().trim().min(3).max(150),
  url: z.string().url().max(500),
  cursor: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isWhatsAppDropConfigured()) {
    return NextResponse.json({ error: "WhatsApp Cloud API is not configured." }, { status: 503 });
  }

  const parsed = campaignSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0]?.message || "Invalid campaign" }, { status: 400 });

  const recipients = await prisma.phoneSignup.findMany({
    where: { whatsappOptIn: true, unsubscribedAt: null },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: 50,
    ...(parsed.data.cursor ? { cursor: { id: parsed.data.cursor }, skip: 1 } : {}),
  });

  let sent = 0;
  for (const recipient of recipients) {
    const delivered = await sendWhatsAppDropAlert({
      phone: recipient.phone,
      headline: parsed.data.headline,
      url: parsed.data.url,
    });
    if (delivered) {
      sent += 1;
      await prisma.phoneSignup.update({ where: { id: recipient.id }, data: { lastSentAt: new Date() } });
    }
  }

  const nextCursor = recipients.length === 50 ? recipients.at(-1)?.id ?? null : null;
  const remaining = nextCursor
    ? await prisma.phoneSignup.count({
        where: {
          whatsappOptIn: true,
          unsubscribedAt: null,
          OR: [
            { createdAt: { gt: recipients.at(-1)!.createdAt } },
            { createdAt: recipients.at(-1)!.createdAt, id: { gt: recipients.at(-1)!.id } },
          ],
        },
      })
    : 0;
  return NextResponse.json({ ok: true, attempted: recipients.length, sent, remaining, nextCursor });
}
