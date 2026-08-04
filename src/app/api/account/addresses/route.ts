import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const addressSchema = z.object({
  name: z.string().min(2).max(100),
  phone: z.string().regex(/^(\+233|0)\d[\d\s\-]{7,17}$/, "Enter a valid Ghana phone number"),
  address: z.string().min(5).max(200),
  city: z.string().max(80).optional(),
  region: z.string().max(80).optional(),
  isDefault: z.boolean().optional(),
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const addresses = await prisma.address.findMany({
    where: { userId: session.userId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ addresses });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = addressSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
  }
  const data = parsed.data;

  if (data.isDefault) {
    await prisma.address.updateMany({
      where: { userId: session.userId },
      data: { isDefault: false },
    });
  }

  const existing = await prisma.address.count({ where: { userId: session.userId } });

  const address = await prisma.address.create({
    data: {
      userId: session.userId,
      name: data.name,
      phone: data.phone,
      address: data.address,
      city: data.city ?? "",
      region: data.region ?? "Greater Accra",
      isDefault: data.isDefault ?? existing === 0,
    },
  });

  return NextResponse.json({ address }, { status: 201 });
}
