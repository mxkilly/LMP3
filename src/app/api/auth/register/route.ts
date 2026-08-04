import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSession } from "@/lib/auth";
import { rateLimit, getClientIp, LIMITS } from "@/lib/rateLimit";
import { z } from "zod";

const registerSchema = z.object({
  name:     z.string().min(2).max(100).trim(),
  email:    z.string().email().max(255).toLowerCase(),
  phone:    z.string().max(20).optional(),
  password: z.string().min(12, "Use at least 12 characters for your password").max(128),
});

export async function POST(req: NextRequest) {
  // Rate limit
  const ip = getClientIp(req);
  if (!(await rateLimit(`register:${ip}`, LIMITS.register.limit, LIMITS.register.windowMs))) {
    return NextResponse.json({ error: "Too many registration attempts. Please try again later." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const data = registerSchema.parse(body);

    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      return NextResponse.json({ error: "Email already registered" }, { status: 409 });
    }

    const user = await prisma.user.create({
      data: {
        name:     data.name,
        email:    data.email,
        phone:    data.phone ?? null,
        password: hashPassword(data.password),
      },
    });

    await setSession(user.id);

    return NextResponse.json(
      { user: { id: user.id, name: user.name, email: user.email } },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.errors[0]?.message ?? "Invalid registration data" },
        { status: 400 }
      );
    }
    console.error("[auth/register]", error);
    return NextResponse.json({ error: "Registration failed. Please try again." }, { status: 500 });
  }
}
