import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import HeroBanner from "@/components/home/HeroBanner";
import HeaderTicker from "@/components/home/HeaderTicker";
import CategoryGrid from "@/components/home/CategoryGrid";
import ProductRow from "@/components/home/ProductRow";
import Newsletter from "@/components/home/Newsletter";
import { coverNote } from "@/lib/lookbook";
import { styleProfile, styleGroup } from "@/lib/styleEdits";
import SocialGallery from "@/components/home/SocialGallery";
import { getPublicSettings } from "@/lib/siteSettings.server";
import { getHomepageCategories } from "@/lib/categoryData";
import { heroDisplayEnabled } from "@/lib/heroBanners";
import ShopShortcuts from "@/components/home/ShopShortcuts";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicSettings();
  return {
    title: settings.site_tagline,
    description: settings.meta_description,
    alternates: { canonical: "/" },
  };
}

export const dynamic = "force-dynamic";

/**
 * Collapse each product's approved reviews into one rollup, so cards can draw
 * stars and a review count without shipping the full review list to the client.
 */
function attachRatingSummary<T extends { reviews: { rating: number }[] }>(products: T[]) {
  return products.map(({ reviews, ...rest }) => ({
    ...rest,
    ratingSummary: reviews.length
      ? {
          average: reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length,
          count: reviews.length,
        }
      : null,
  }));
}

async function getHomeProducts() {
  // Fetch admin-configured section limits alongside products
  const limitSettings = await prisma.siteSetting.findMany({
    where: {
      key: {
        in: [
          "homepage_new_in_limit",
          "homepage_trending_limit",
          "homepage_hot_deals_limit",
          "homepage_influencer_limit",
        ],
      },
    },
  });

  const limitMap = Object.fromEntries(
    limitSettings.map((s) => [s.key, Math.min(20, Math.max(1, parseInt(s.value, 10) || 5))])
  );

  // Five products in a four-column grid leaves a lone orphan card at the end
  // of every row, which reads as an unfinished shelf. Eight fills two rows.
  // The catalog holds 45 trending, 57 on deal and 99 featured, so there is
  // ample stock to fill these without repeating.
  const newInLimit       = limitMap.homepage_new_in_limit       ?? 8;
  const trendingLimit    = limitMap.homepage_trending_limit      ?? 8;
  const hotDealsLimit    = limitMap.homepage_hot_deals_limit     ?? 8;
  const influencerLimit  = limitMap.homepage_influencer_limit    ?? 8;

  const [newIn, trending, deals, featured] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true, isNew: true },
      orderBy: { createdAt: "desc" },
      take: newInLimit,
      include: {
        images: { orderBy: { position: "asc" }, take: 2 },
        variants: { where: { isActive: true } },
        reviews: { where: { isApproved: true }, select: { rating: true } },
      },
    }),
    prisma.product.findMany({
      where: { isActive: true, isTrending: true },
      take: trendingLimit,
      include: {
        images: { orderBy: { position: "asc" }, take: 2 },
        variants: { where: { isActive: true } },
        reviews: { where: { isApproved: true }, select: { rating: true } },
      },
    }),
    prisma.product.findMany({
      where: {
        isActive: true,
        comparePrice: { gt: prisma.product.fields.price },
      },
      orderBy: { createdAt: "desc" },
      take: hotDealsLimit,
      include: {
        images: { orderBy: { position: "asc" }, take: 2 },
        variants: { where: { isActive: true } },
        reviews: { where: { isApproved: true }, select: { rating: true } },
      },
    }),
    prisma.product.findMany({
      where: { isActive: true, isFeatured: true },
      take: influencerLimit,
      include: {
        images: { orderBy: { position: "asc" }, take: 2 },
        variants: { where: { isActive: true } },
        reviews: { where: { isApproved: true }, select: { rating: true } },
      },
    }),
  ]);

  return {
    newIn: attachRatingSummary(newIn),
    trending: attachRatingSummary(trending),
    deals: attachRatingSummary(deals),
    featured: attachRatingSummary(featured),
  };
}

async function getLooks() {
  const items = await prisma.product.findMany({
    where: { isActive: true, category: { isActive: true }, variants: { some: { isActive: true, stock: { gt: 0 } } }, images: { some: {} } },
    select: {
      name: true, slug: true, price: true, tags: true, category: { select: { slug: true } },
      images: { orderBy: { position: "asc" }, take: 1, select: { id: true, url: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  const styled = items.map(item => ({ ...item, group: styleGroup(item), ...styleProfile(item, coverNote(item.images[0]?.id)) }));
  return [
    { id: "scarlet", title: "After hours", groups: ["dresses", "shoes", "bags"] },
    { id: "tailored", title: "Sharp lines", groups: ["shirts", "bottoms", "watches"] },
    { id: "indigo", title: "In denim", groups: ["dresses", "bags", "shoes"] },
    { id: "rose", title: "Soft pink", groups: ["dresses", "shoes", "bags"] },
  ].flatMap(({ id, title, groups }) => {
    const [lead, ...extras] = groups.map(group => styled.find(item => item.look === id && item.group === group));
    if (!lead || !lead.occasions.length || !extras.some(Boolean)) return [];
    const pieces = [lead, ...extras].flatMap(item => item ? [{
      name: item.name, slug: item.slug, image: item.images[0].url, price: Number(item.price),
    }] : []);
    return [{ title, occasion: lead.occasions[0], pieces }];
  });
}

export default async function HomePage() {
  const [{ newIn, trending, deals, featured }, categories, settings, looks] = await Promise.all([
    getHomeProducts(),
    getHomepageCategories(),
    getPublicSettings(),
    getLooks(),
  ]);
  const showHero = heroDisplayEnabled(settings.storefront_hero_enabled);

  return (
    <>
      {showHero && <HeroBanner looks={looks} />}
      <HeaderTicker />
      <ShopShortcuts />
      <CategoryGrid categories={categories} />

      <ProductRow
        title="New In"
        subtitle="Just Dropped"
        products={newIn}
        viewAllHref="/shop?isNew=true"
        accentColor="#C9A84C"
      />

      <ProductRow
        title="Trending Now"
        subtitle="The trend edit"
        products={trending}
        viewAllHref="/shop?isTrending=true"
        accentColor="#D62828"
      />

      <ProductRow
        title="Hot Deals"
        subtitle="Reduced prices"
        products={deals}
        viewAllHref="/shop?sale=true"
        accentColor="#D62828"
      />

      <ProductRow
        title="Featured styles"
        subtitle="LAMPSI selects"
        products={featured}
        viewAllHref="/shop?isFeatured=true"
        accentColor="#C9A84C"
      />

      <SocialGallery />

      <Newsletter />
    </>
  );
}
