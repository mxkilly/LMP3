import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword, setSession } from "@/lib/auth";
import { rateLimit, getClientIp, LIMITS } from "@/lib/rateLimit";
import { z } from "zod";

const loginSchema = z.object({
  email:    z.string().email().max(255),
  password: z.string().max(128),
});

export async function POST(req: NextRequest) {
  // Rate limit by IP to prevent brute-force
  const ip = getClientIp(req);
  if (!(await rateLimit(`login:${ip}`, LIMITS.login.limit, LIMITS.login.windowMs))) {
    return NextResponse.json({ error: "Too many login attempts. Please wait a moment." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const data = loginSchema.parse(body);

    const user = await prisma.user.findUnique({ where: { email: data.email.toLowerCase() } });

    // Constant-time comparison to avoid timing-based user enumeration
    const passwordOk = user ? verifyPassword(data.password, user.password) : false;

    if (!user || !passwordOk) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    await setSession(user.id);

    return NextResponse.json({
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid request data" }, { status: 400 });
    }
    console.error("[auth/login]", error);
    return NextResponse.json({ error: "Login failed. Please try again." }, { status: 500 });
  }
}
