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
  setupToken: z.string().max(512).optional().default(""),
});

function matchesSetupToken(value: string, expected: string): boolean {
  const valueHash = createHash("sha256").update(value).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(valueHash, expectedHash);
}

/**
 * Lets the registration screen determine whether this is first-time setup or
 * an authenticated administrator adding a colleague. No private user data is
 * returned.
 */
export async function GET() {
  const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
  const authenticated = adminCount > 0 ? Boolean(await getAdminSession()) : false;

  return NextResponse.json({
    adminExists: adminCount > 0,
    authenticated,
  });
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
      if (!setupToken || !data.setupToken || !matchesSetupToken(data.setupToken, setupToken)) {
        return NextResponse.json({ error: "A valid administrator setup token is required." }, { status: 403 });
      }
    } else if (!(await getAdminSession())) {
      return NextResponse.json({ error: "Only a signed-in administrator can create another administrator." }, { status: 403 });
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

    const isFirstAdmin = adminCount === 0;
    if (isFirstAdmin) await setAdminSession(admin.id);

    return NextResponse.json({ admin, isFirstAdmin }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0]?.message ?? "Invalid registration data." }, { status: 400 });
    }
    console.error("[admin/register]", error);
    return NextResponse.json({ error: "Unable to create administrator." }, { status: 500 });
  }
}
