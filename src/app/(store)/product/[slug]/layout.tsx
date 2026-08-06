import type { Metadata } from "next";
import Script from "next/script";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getPublicSettings } from "@/lib/siteSettings.server";
import { absoluteUrl } from "@/lib/siteUrl";

async function getProduct(slug: string) {
  return prisma.product.findUnique({
    where: { slug },
    include: {
      category: { select: { name: true, slug: true } },
      images: { orderBy: { position: "asc" }, take: 6 },
      variants: { where: { isActive: true }, select: { stock: true, price: true, sku: true } },
      reviews: { where: { isApproved: true }, select: { rating: true } },
    },
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return { title: "Product not found", robots: { index: false, follow: false } };

  const description = (product.description || `${product.name} from ${product.category.name}.`)
    .replace(/\s+/g, " ")
    .slice(0, 160);
  const images = product.images.map((image) => ({ url: image.url, alt: image.alt || product.name }));

  return {
    title: product.name,
    description,
    alternates: { canonical: `/product/${slug}` },
    robots: product.isActive ? undefined : { index: false, follow: true },
    openGraph: {
      type: "website",
      title: product.name,
      description,
      url: `/product/${slug}`,
      images,
    },
    twitter: { card: "summary_large_image", title: product.name, description, images: images.map((image) => image.url) },
  };
}

export default async function ProductLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [product, settings] = await Promise.all([getProduct(slug), getPublicSettings()]);
  if (!product || !product.isActive) notFound();

  const variantPrice = product.variants.find((variant) => variant.price != null)?.price;
  const price = Number(variantPrice ?? product.price);
  const ratingCount = product.reviews.length;
  const ratingValue = ratingCount
    ? product.reviews.reduce((sum, review) => sum + review.rating, 0) / ratingCount
    : undefined;

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description || undefined,
    image: product.images.map((image) => absoluteUrl(image.url)),
    sku: product.variants.find((variant) => variant.sku)?.sku || product.id,
    brand: { "@type": "Brand", name: settings.site_name },
    category: product.category.name,
    offers: {
      "@type": "Offer",
      url: absoluteUrl(`/product/${slug}`),
      priceCurrency: "GHS",
      price: price.toFixed(2),
      availability: product.variants.some((variant) => variant.stock > 0)
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    },
    ...(ratingValue
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: ratingValue.toFixed(1), reviewCount: ratingCount } }
      : {}),
  };

  return (
    <>
      <Script id={`product-jsonld-${product.id}`} type="application/ld+json">
        {JSON.stringify(structuredData).replace(/</g, "\\u003c")}
      </Script>
      {children}
    </>
  );
}
