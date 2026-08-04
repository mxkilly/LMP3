import { createHash, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { hashPassword, getAdminSession, setAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getClientIp, LIMITS, rateLimit } from "@/lib/rateLimit";
import { z } from "zod";

const registrationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(255).toLowerCase(),
  password: z.string().min(12, "Use at least 12 characters for the administrator password").max(128),
  setupToken: z.string().min(1).max(512),
});

function matchesSetupToken(value: string, expected: string): boolean {
  const valueHash = createHash("sha256").update(value).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(valueHash, expectedHash);
}

/**
 * Secure first-admin registration. Once an admin exists, only an authenticated
 * administrator may add another admin through this endpoint.
 */
export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await rateLimit(`admin-register:${ip}`, LIMITS.register.limit, LIMITS.register.windowMs))) {
    return NextResponse.json({ error: "Too many registration attempts. Please try again later." }, { status: 429 });
  }

  try {
    const data = registrationSchema.parse(await req.json());
    const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });

    if (adminCount === 0) {
      const setupToken = process.env.ADMIN_SETUP_TOKEN;
      if (!setupToken || !matchesSetupToken(data.setupToken, setupToken)) {
        return NextResponse.json({ error: "A valid administrator setup token is required." }, { status: 403 });
      }
    } else if (!(await getAdminSession())) {
      return NextResponse.json({ error: "Only an administrator can create another administrator." }, { status: 403 });
    }

    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const admin = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        password: hashPassword(data.password),
        role: "ADMIN",
      },
      select: { id: true, name: true, email: true },
    });

    if (adminCount === 0) await setAdminSession(admin.id);

    return NextResponse.json({ admin }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0]?.message ?? "Invalid registration data." }, { status: 400 });
    }
    console.error("[admin/register]", error);
    return NextResponse.json({ error: "Unable to create administrator." }, { status: 500 });
  }
}
