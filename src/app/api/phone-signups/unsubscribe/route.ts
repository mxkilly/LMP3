import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, LIMITS, rateLimit } from "@/lib/rateLimit";
import { normalizeGhanaWhatsAppNumber } from "@/lib/whatsapp";
import { z } from "zod";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await rateLimit(`phone-unsubscribe:${ip}`, LIMITS.phoneSignup.limit, LIMITS.phoneSignup.windowMs))) {
    return NextResponse.json({ error: "Too many attempts. Please wait." }, { status: 429 });
  }
  const parsed = z.object({ phone: z.string().min(9).max(30) }).safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid phone number." }, { status: 400 });
  const digits = normalizeGhanaWhatsAppNumber(parsed.data.phone);
  if (!digits) return NextResponse.json({ error: "Enter a valid Ghana phone number." }, { status: 400 });
  await prisma.phoneSignup.updateMany({
    where: { normalizedPhone: `+${digits}` },
    data: { whatsappOptIn: false, unsubscribedAt: new Date() },
  });
  return NextResponse.json({ ok: true });
}
