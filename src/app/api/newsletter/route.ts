import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimit, getClientIp, LIMITS } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await rateLimit(`newsletter:${ip}`, LIMITS.phoneSignup.limit, LIMITS.phoneSignup.windowMs))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const { email } = await req.json();
  if (!email || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Valid email required" }, { status: 400 });
  }

  // Check for duplicate
  const existing = await prisma.emailSignup.findFirst({
    where: { email: email.toLowerCase().trim() },
  });

  if (existing) {
    return NextResponse.json({ ok: true, alreadySubscribed: true });
  }

  await prisma.emailSignup.create({
    data: { email: email.toLowerCase().trim(), source: "footer" },
  });

  return NextResponse.json({ ok: true });
}
