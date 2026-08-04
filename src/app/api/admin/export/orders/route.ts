import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";

function escapeCsv(value: unknown): string {
  const raw = String(value ?? "");
  // Prevent spreadsheet formula execution when exported user content is opened.
  const str = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(req: NextRequest) {
  const ok = await getAdminSession();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");

  const orders = await prisma.order.findMany({
    where: status ? { status } : {},
    orderBy: { createdAt: "desc" },
    include: { items: true },
  });

  const headers = [
    "Order #", "Date", "Customer", "Email", "Phone",
    "City", "Region", "Address", "Items", "Subtotal",
    "Delivery Fee", "Discount", "Total", "Payment Method",
    "Payment Status", "Delivery Method", "Status",
    "Tracking Number", "Coupon", "Notes", "Admin Notes",
  ];

  const rows = orders.map((o) => [
    o.orderNumber,
    new Date(o.createdAt).toISOString().slice(0, 10),
    o.name,
    o.email,
    o.phone,
    o.city,
    o.region,
    o.address,
    o.items.map((i) => `${i.name} x${i.quantity}`).join("; "),
    o.subtotal.toFixed(2),
    o.deliveryFee.toFixed(2),
    o.discount.toFixed(2),
    o.total.toFixed(2),
    o.paymentMethod,
    o.paymentStatus,
    o.deliveryMethod,
    o.status,
    o.trackingNumber ?? "",
    o.couponCode ?? "",
    o.notes ?? "",
    o.adminNotes ?? "",
  ]);

  const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="orders-${new Date().toISOString().slice(0,10)}.csv"`,
    },
  });
}
