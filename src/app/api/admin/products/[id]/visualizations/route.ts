import { del } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const product = await prisma.product.findUnique({ where: { id }, select: { id: true } });
  if (!product) return NextResponse.json({ error: "Product not found." }, { status: 404 });
  const cached = await prisma.productVisualization.findMany({ where: { productId: id }, select: { imageUrl: true } });
  const urls = cached.flatMap((entry) => entry.imageUrl ? [entry.imageUrl] : []);
  try {
    if (urls.length && process.env.BLOB_READ_WRITE_TOKEN) await del(urls);
    const removed = await prisma.productVisualization.deleteMany({ where: { productId: id } });
    return NextResponse.json({ removed: removed.count });
  } catch {
    return NextResponse.json({ error: "Cached visualizations could not be cleared." }, { status: 502 });
  }
}
