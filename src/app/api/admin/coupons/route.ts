import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { roundMoney } from "@/lib/commerceRules";

const createSchema = z.object({
  code: z.string().trim().min(3).max(40).regex(/^[A-Z0-9_-]+$/i),
  type: z.enum(["PERCENTAGE", "FIXED"]),
  value: z.coerce.number().positive().max(10_000_000),
  description: z.string().trim().max(300).optional().nullable(),
  minOrder: z.coerce.number().min(0).max(10_000_000).optional().nullable(),
  maxUses: z.coerce.number().int().positive().max(10_000_000).optional().nullable(),
  expiresAt: z.string().datetime().optional().nullable(),
}).superRefine((value, context) => {
  if (value.type === "PERCENTAGE" && value.value > 100) context.addIssue({ code: z.ZodIssueCode.custom, path: ["value"], message: "Percentage discounts cannot exceed 100%." });
  if (value.expiresAt && new Date(value.expiresAt) <= new Date()) context.addIssue({ code: z.ZodIssueCode.custom, path: ["expiresAt"], message: "Expiry date must be in the future." });
});

export async function GET() {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ coupons: await prisma.coupon.findMany({ orderBy: { createdAt: "desc" } }) });
}

export async function POST(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0]?.message || "Invalid coupon" }, { status: 400 });
  try {
    const data = parsed.data;
    const coupon = await prisma.coupon.create({ data: {
      code: data.code.toUpperCase(), type: data.type, value: roundMoney(data.value),
      description: data.description || null, minOrder: data.minOrder == null ? null : roundMoney(data.minOrder),
      maxUses: data.maxUses ?? null, expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
    } });
    return NextResponse.json({ coupon }, { status: 201 });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") return NextResponse.json({ error: "A coupon with this code already exists." }, { status: 409 });
    console.error("[admin/coupons]", error); return NextResponse.json({ error: "Failed to create coupon" }, { status: 500 });
  }
}
