import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { email: true },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const orders = await prisma.order.findMany({
    where: {
      OR: [
        { userId: session.userId },
        // Preserve access to legacy guest orders created with the account email.
        { email: user.email },
      ],
    },
    orderBy: { createdAt: "desc" },
    include: {
      items: {
        select: {
          id: true,
          name: true,
          price: true,
          quantity: true,
          size: true,
          imageUrl: true,
        },
      },
    },
  });

  return NextResponse.json({ orders });
}
