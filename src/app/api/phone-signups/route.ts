import { after, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimit, getClientIp, LIMITS } from "@/lib/rateLimit";
import { getSettingMap } from "@/lib/siteSettings.server";
import { normalizeGhanaWhatsAppNumber, sendWhatsAppOptInConfirmation } from "@/lib/whatsapp";
import { z } from "zod";

const schema = z.object({
  phone: z.string().min(9).max(30),
  source: z.string().max(50).optional(),
  consent: z.literal(true),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await rateLimit(`phone-signup:${ip}`, LIMITS.phoneSignup.limit, LIMITS.phoneSignup.windowMs))) {
    return NextResponse.json({ error: "Too many sign-up attempts. Please wait." }, { status: 429 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid number and confirm marketing consent." }, { status: 400 });
  }

  const normalizedDigits = normalizeGhanaWhatsAppNumber(parsed.data.phone);
  if (!normalizedDigits) {
    return NextResponse.json({ error: "Enter a valid Ghana phone number (e.g. 0244 000 000)" }, { status: 400 });
  }

  const settings = await getSettingMap(["marketing_whatsapp_enabled"]);
  if (settings.marketing_whatsapp_enabled !== "true") {
    return NextResponse.json({ error: "WhatsApp marketing signups are not currently enabled." }, { status: 503 });
  }

  const normalizedPhone = `+${normalizedDigits}`;
  const existing = await prisma.phoneSignup.findUnique({ where: { normalizedPhone } });
  const signup = existing
    ? await prisma.phoneSignup.update({
        where: { normalizedPhone },
        data: {
          phone: normalizedPhone,
          source: parsed.data.source || existing.source,
          whatsappOptIn: true,
          consentAt: new Date(),
          unsubscribedAt: null,
        },
      })
    : await prisma.phoneSignup.create({
        data: {
          phone: normalizedPhone,
          normalizedPhone,
          source: parsed.data.source || "newsletter",
          whatsappOptIn: true,
          consentAt: new Date(),
        },
      });

  after(() => sendWhatsAppOptInConfirmation(signup.phone));
  return NextResponse.json({ ok: true });
}
