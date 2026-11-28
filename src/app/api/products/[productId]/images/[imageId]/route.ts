import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  DELIVERABLE_PRODUCT_IMAGE_TYPES,
  isApprovedProductImageUrl,
  MAX_DELIVERED_PRODUCT_IMAGE_BYTES,
  PRODUCT_IMAGE_FETCH_TIMEOUT_MS,
  productImageFilename,
  resolvedProductImageUrl,
} from "@/lib/productImageDelivery";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ productId: string; imageId: string }> },
) {
  const { productId, imageId } = await params;
  const image = await prisma.productImage.findFirst({
    where: { id: imageId, productId, product: { isActive: true } },
    select: {
      url: true,
      position: true,
      product: { select: { name: true } },
    },
  });
  if (!image) return NextResponse.json({ error: "Product image not found." }, { status: 404 });

  const requestOrigin = request.nextUrl.origin;
  if (!isApprovedProductImageUrl(image.url, requestOrigin)) {
    return NextResponse.json({ error: "This product image source is not approved for download." }, { status: 422 });
  }
  const source = resolvedProductImageUrl(image.url, requestOrigin);
  if (!source) return NextResponse.json({ error: "Invalid product image source." }, { status: 422 });

  try {
    const response = await fetch(source, {
      headers: { Accept: "image/avif,image/webp,image/png,image/jpeg,image/gif" },
      redirect: "manual",
      signal: AbortSignal.timeout(PRODUCT_IMAGE_FETCH_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok || response.status >= 300) {
      return NextResponse.json({ error: "The product image is unavailable." }, { status: 502 });
    }

    const contentType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
    if (!DELIVERABLE_PRODUCT_IMAGE_TYPES.has(contentType)) {
      return NextResponse.json({ error: "The product image format is not supported." }, { status: 415 });
    }
    const declaredLength = Number(response.headers.get("content-length") ?? 0);
    if (declaredLength > MAX_DELIVERED_PRODUCT_IMAGE_BYTES) {
      return NextResponse.json({ error: "The product image is too large." }, { status: 413 });
    }

    const bytes = await response.arrayBuffer();
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_DELIVERED_PRODUCT_IMAGE_BYTES) {
      return NextResponse.json({ error: "The product image is empty or too large." }, { status: 413 });
    }
    const filename = productImageFilename(image.product.name, contentType, image.position + 1);
    return new NextResponse(bytes, {
      headers: {
        "Cache-Control": "private, max-age=300",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(bytes.byteLength),
        "Content-Type": contentType,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "The product image could not be prepared." }, { status: 502 });
  }
}
