import { NextRequest, NextResponse } from "next/server";
import { getSession, verifyPassword, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const profileSchema = z.object({
  name:  z.string().min(1).max(100).optional(),
  email: z.string().email().max(255).optional(),
  phone: z.string().max(30).nullable().optional(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword:     z.string().min(8).max(128),
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, phone: true, role: true, createdAt: true },
  });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  return NextResponse.json({ user });
}

export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const b = body as Record<string, unknown>;

  // Password change path
  if (b.currentPassword !== undefined || b.newPassword !== undefined) {
    const parsed = passwordSchema.safeParse(b);
    if (!parsed.success) return NextResponse.json({ error: "newPassword must be at least 8 characters" }, { status: 400 });

    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
    if (!verifyPassword(parsed.data.currentPassword, user.password)) {
      return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
    }

    await prisma.user.update({
      where: { id: session.userId },
      data: { password: hashPassword(parsed.data.newPassword) },
    });
    return NextResponse.json({ ok: true });
  }

  // Profile update path
  const parsed = profileSchema.safeParse(b);
  if (!parsed.success) return NextResponse.json({ error: "Invalid data" }, { status: 400 });

  if (parsed.data.email) {
    const conflict = await prisma.user.findFirst({
      where: { email: parsed.data.email.toLowerCase(), NOT: { id: session.userId } },
    });
    if (conflict) return NextResponse.json({ error: "Email already in use by another account" }, { status: 409 });
  }

  const user = await prisma.user.update({
    where: { id: session.userId },
    data: {
      ...(parsed.data.name  !== undefined && { name: parsed.data.name }),
      ...(parsed.data.email !== undefined && { email: parsed.data.email.toLowerCase() }),
      ...(parsed.data.phone !== undefined && { phone: parsed.data.phone }),
    },
    select: { id: true, name: true, email: true, phone: true },
  });

  return NextResponse.json({ user });
}
