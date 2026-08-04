import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, LIMITS, rateLimit } from "@/lib/rateLimit";
import { escapeHtml } from "@/lib/html";

const requestSchema = z.object({
  email: z.string().email().max(255),
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3007";
const FROM_EMAIL = process.env.FROM_EMAIL || "LAMPSI <noreply@lampsi.com>";
const RESEND_API_KEY = process.env.RESEND_API_KEY;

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

  if (!RESEND_API_KEY && process.env.NODE_ENV === "production") {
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

  const resetUrl = `${SITE_URL.replace(/\/$/, "")}/auth/reset-password?token=${encodeURIComponent(rawToken)}`;

  if (RESEND_API_KEY) {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: FROM_EMAIL,
          to: [user.email],
          subject: "Reset your LAMPSI password",
          html: `
            <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">
              <h2 style="font-weight:900;margin-bottom:8px">Reset your password</h2>
              <p>Hi ${escapeHtml(user.name)},</p>
              <p>We received a request to reset your LAMPSI account password. Click the button below to set a new password. This link expires in <strong>1 hour</strong>.</p>
              <a href="${resetUrl}" style="display:inline-block;margin:20px 0;padding:14px 28px;background:#1C1917;color:#fff;font-weight:700;text-decoration:none;border-radius:2px">
                Reset Password
              </a>
              <p style="font-size:12px;color:#888">If you did not request this, you can ignore this email. Your password will not change.</p>
            </div>
          `,
        }),
        signal: AbortSignal.timeout(10_000),
      });

      if (!response.ok) {
        console.error("[auth/forgot-password] Resend rejected the email", response.status);
      }
    } catch (error) {
      console.error("[auth/forgot-password] Email delivery failed", error);
    }
  } else {
    console.log(`[Password Reset][development] ${resetUrl}`);
  }

  return NextResponse.json({ ok: true });
}
