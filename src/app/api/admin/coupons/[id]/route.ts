import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { roundMoney } from "@/lib/commerceRules";

const patchSchema = z.object({
  isActive: z.boolean().optional(), description: z.string().trim().max(300).optional().nullable(),
  type: z.enum(["PERCENTAGE", "FIXED"]).optional(), value: z.coerce.number().positive().max(10_000_000).optional(),
  minOrder: z.coerce.number().min(0).max(10_000_000).optional().nullable(),
  maxUses: z.coerce.number().int().positive().max(10_000_000).optional().nullable(),
  expiresAt: z.string().datetime().optional().nullable(),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0]?.message || "Invalid coupon update" }, { status: 400 });
  const { id } = await params;
  const current = await prisma.coupon.findUnique({ where: { id } });
  if (!current) return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
  const nextType = parsed.data.type ?? current.type;
  const nextValue = parsed.data.value ?? Number(current.value);
  if (nextType === "PERCENTAGE" && nextValue > 100) return NextResponse.json({ error: "Percentage discounts cannot exceed 100%." }, { status: 400 });
  if (parsed.data.expiresAt && new Date(parsed.data.expiresAt) <= new Date()) return NextResponse.json({ error: "Expiry date must be in the future." }, { status: 400 });
  if (parsed.data.maxUses !== undefined && parsed.data.maxUses !== null && parsed.data.maxUses < current.usedCount) {
    return NextResponse.json({ error: `Maximum uses cannot be below the existing usage count (${current.usedCount}).` }, { status: 400 });
  }
  const data = parsed.data;
  const coupon = await prisma.coupon.update({ where: { id }, data: {
    ...(data.isActive !== undefined && { isActive: data.isActive }),
    ...(data.description !== undefined && { description: data.description || null }),
    ...(data.type !== undefined && { type: data.type }),
    ...(data.value !== undefined && { value: roundMoney(data.value) }),
    ...(data.minOrder !== undefined && { minOrder: data.minOrder == null ? null : roundMoney(data.minOrder) }),
    ...(data.maxUses !== undefined && { maxUses: data.maxUses }),
    ...(data.expiresAt !== undefined && { expiresAt: data.expiresAt ? new Date(data.expiresAt) : null }),
  } });
  return NextResponse.json({ coupon });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  await prisma.coupon.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
