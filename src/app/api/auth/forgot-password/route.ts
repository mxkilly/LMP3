import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, LIMITS, rateLimit } from "@/lib/rateLimit";
import { sendPasswordResetEmail } from "@/lib/email";
import { getSiteUrl } from "@/lib/siteUrl";

const requestSchema = z.object({
  email: z.string().email().max(255),
});


function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await rateLimit(`password-reset:${ip}`, LIMITS.passwordReset.limit, LIMITS.passwordReset.windowMs))) {
    return NextResponse.json({ error: "Too many reset requests. Please try again later." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email.toLowerCase().trim() },
  });

  // Always return the same result to prevent account enumeration.
  if (!user) {
    return NextResponse.json({ ok: true });
  }

  if ((!process.env.RESEND_API_KEY || !process.env.FROM_EMAIL) && process.env.NODE_ENV === "production") {
    console.error("[auth/forgot-password] RESEND_API_KEY is not configured");
    return NextResponse.json({ ok: true });
  }

  await prisma.passwordResetToken.updateMany({
    where: { userId: user.id, used: false },
    data: { used: true },
  });

  const rawToken = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

  await prisma.passwordResetToken.create({
    data: { userId: user.id, token: hashResetToken(rawToken), expiresAt },
  });

  const resetUrl = `${getSiteUrl()}/auth/reset-password?token=${encodeURIComponent(rawToken)}`;

  if (process.env.RESEND_API_KEY && process.env.FROM_EMAIL) {
    await sendPasswordResetEmail({ email: user.email, name: user.name, resetUrl });
  } else {
    console.log(`[Password Reset][development] ${resetUrl}`);
  }

  return NextResponse.json({ ok: true });
}
