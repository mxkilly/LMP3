import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";

const CATEGORY_FALLBACKS: Record<string, { title: string; description: string }> = {
  women: { title: "Women's Fashion", description: "Dresses, tops, jeans, sets and more." },
  men: { title: "Men's Fashion", description: "Shirts, trousers, streetwear and more." },
  "curve-plus": { title: "Curve+ Fashion", description: "Inclusive styles for every body." },
  kids: { title: "Kids' Fashion", description: "Styles for boys, girls and babies." },
  shoes: { title: "Shoes", description: "Heels, sneakers, sandals and more." },
  bags: { title: "Bags & Accessories", description: "Handbags, backpacks and accessories." },
  "ankara-inspired": { title: "Ankara-Inspired", description: "African-print inspired designs." },
  "kente-inspired": { title: "Kente-Inspired", description: "Styles inspired by Ghana's heritage." },
  sale: { title: "Sale", description: "Limited-time discounts while stock lasts." },
  dresses: { title: "Dresses", description: "Midi, maxi, mini and party dresses." },
};

function titleFromSlug(slug: string): string {
  return slug.replace(/-/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const fallback = CATEGORY_FALLBACKS[slug] ?? {
    title: titleFromSlug(slug),
    description: "Browse this collection.",
  };

  const category = await prisma.category.findUnique({
    where: { slug },
    select: { name: true, description: true, image: true, isActive: true },
  });

  const title = category?.name || fallback.title;
  const description = category?.description || fallback.description;

  return {
    title,
    description,
    alternates: { canonical: `/category/${slug}` },
    robots: category && !category.isActive ? { index: false, follow: true } : undefined,
    openGraph: {
      title,
      description,
      url: `/category/${slug}`,
      type: "website",
      ...(category?.image ? { images: [{ url: category.image, alt: title }] } : {}),
    },
  };
}

export default function CategoryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
