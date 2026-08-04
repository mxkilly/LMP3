import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimit, getClientIp, LIMITS } from "@/lib/rateLimit";

function normalizeGhana(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("233") && digits.length === 12) return "+" + digits;
  if (digits.startsWith("0") && digits.length === 10) return "+233" + digits.slice(1);
  return null;
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await rateLimit(`phone-signup:${ip}`, LIMITS.phoneSignup.limit, LIMITS.phoneSignup.windowMs))) {
    return NextResponse.json({ error: "Too many sign-up attempts. Please wait." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const { phone, source } = body as { phone?: unknown; source?: unknown };

    const normalized = normalizeGhana(String(phone ?? ""));
    if (!normalized) {
      return NextResponse.json(
        { error: "Enter a valid Ghana phone number (e.g. 0244 000 000)" },
        { status: 400 }
      );
    }

    const sourceStr = typeof source === "string" && source.length <= 50 ? source : "newsletter";

    await prisma.phoneSignup.create({ data: { phone: normalized, source: sourceStr } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[phone-signups]", error);
    return NextResponse.json({ error: "Failed to register. Please try again." }, { status: 500 });
  }
}
