import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import HeroBanner from "@/components/home/HeroBanner";
import CategoryGrid from "@/components/home/CategoryGrid";
import ProductRow from "@/components/home/ProductRow";
import Newsletter from "@/components/home/Newsletter";
import PromoBanner from "@/components/home/PromoBanner";
import SocialGallery from "@/components/home/SocialGallery";
import { getPublicSettings } from "@/lib/siteSettings.server";
import { getHomepageCategories } from "@/lib/categoryData";
import { heroDisplayEnabled } from "@/lib/heroBanners";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicSettings();
  return {
    title: settings.site_tagline,
    description: settings.meta_description,
    alternates: { canonical: "/" },
  };
}

export const dynamic = "force-dynamic";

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

  const newInLimit       = limitMap.homepage_new_in_limit       ?? 5;
  const trendingLimit    = limitMap.homepage_trending_limit      ?? 5;
  const hotDealsLimit    = limitMap.homepage_hot_deals_limit     ?? 5;
  const influencerLimit  = limitMap.homepage_influencer_limit    ?? 5;

  const [newIn, trending, deals, featured] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true, isNew: true },
      orderBy: { createdAt: "desc" },
      take: newInLimit,
      include: {
        images: { orderBy: { position: "asc" }, take: 2 },
        variants: { where: { isActive: true } },
      },
    }),
    prisma.product.findMany({
      where: { isActive: true, isTrending: true },
      take: trendingLimit,
      include: {
        images: { orderBy: { position: "asc" }, take: 2 },
        variants: { where: { isActive: true } },
      },
    }),
    prisma.product.findMany({
      where: {
        isActive: true,
        comparePrice: { not: null },
      },
      orderBy: { createdAt: "desc" },
      take: hotDealsLimit,
      include: {
        images: { orderBy: { position: "asc" }, take: 2 },
        variants: { where: { isActive: true } },
      },
    }),
    prisma.product.findMany({
      where: { isActive: true, isFeatured: true },
      take: influencerLimit,
      include: {
        images: { orderBy: { position: "asc" }, take: 2 },
        variants: { where: { isActive: true } },
      },
    }),
  ]);

  return { newIn, trending, deals, featured };
}

export default async function HomePage() {
  const [{ newIn, trending, deals, featured }, categories, settings] = await Promise.all([
    getHomeProducts(),
    getHomepageCategories(),
    getPublicSettings(),
  ]);
  const showHero = heroDisplayEnabled(settings.storefront_hero_enabled);

  return (
    <>
      {showHero && <HeroBanner />}
      <CategoryGrid categories={categories} />

      <ProductRow
        title="New In"
        subtitle="Just Dropped"
        products={newIn}
        viewAllHref="/shop?sort=newest"
        accentColor="#C9A84C"
      />

      <PromoBanner
        title="Trending in Ghana 🇬🇭"
        subtitle="What Accra, Kumasi & Takoradi are wearing right now"
        bg="bg-brand-black"
        href="/shop?sort=trending"
      />

      <ProductRow
        title="Trending Now"
        subtitle="Most Wanted"
        products={trending}
        viewAllHref="/shop?sort=trending"
        accentColor="#D62828"
      />

      <ProductRow
        title="Hot Deals"
        subtitle="Limited Time"
        products={deals}
        viewAllHref="/shop?sale=true"
        accentColor="#D62828"
      />

      <PromoBanner
        title="Under GH₵100 🔥"
        subtitle="Looks that don't break the bank"
        bg="bg-brand-gold"
        href="/shop?maxPrice=100"
        light
      />

      <ProductRow
        title="Influencer Picks"
        subtitle="As Seen on Social"
        products={featured}
        viewAllHref="/shop?featured=true"
        accentColor="#C9A84C"
      />

      <SocialGallery />

      <Newsletter />
    </>
  );
}
