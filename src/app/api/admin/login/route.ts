import { NextRequest, NextResponse } from "next/server";
import { bootstrapAdministrator, setAdminSession, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getClientIp, LIMITS, rateLimit } from "@/lib/rateLimit";
import { z } from "zod";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().max(128),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await rateLimit(`admin-login:${ip}`, LIMITS.login.limit, LIMITS.login.windowMs))) {
    return NextResponse.json({ error: "Too many login attempts. Please wait a moment." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const data = loginSchema.parse(body);

    await bootstrapAdministrator();
    const admin = await prisma.user.findFirst({
      where: { email: data.email.toLowerCase(), role: "ADMIN" },
    });
    const passwordOk = admin ? verifyPassword(data.password, admin.password) : false;

    if (!admin || !passwordOk) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    await setAdminSession(admin.id);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
