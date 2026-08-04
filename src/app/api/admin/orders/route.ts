import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const ok = await getAdminSession();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get("page") || "1");
  const status = searchParams.get("status");
  const limit = 20;

  const where = status ? { status } : {};

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: { items: true },
    }),
    prisma.order.count({ where }),
  ]);

  return NextResponse.json({ orders, total });
}

export async function PATCH(req: NextRequest) {
  const ok = await getAdminSession();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { id, status, trackingNumber, adminNotes, paymentStatus } = body as {
    id: string;
    status?: string;
    trackingNumber?: string;
    adminNotes?: string;
    paymentStatus?: string;
  };

  const order = await prisma.order.update({
    where: { id },
    data: {
      ...(status        !== undefined && { status }),
      ...(trackingNumber !== undefined && { trackingNumber }),
      ...(adminNotes    !== undefined && { adminNotes }),
      ...(paymentStatus !== undefined && { paymentStatus }),
    },
  });

  return NextResponse.json({ order });
}
