import type { Metadata } from "next";
import { Syne, Manrope } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { CartProvider } from "@/context/CartContext";
import { WishlistProvider } from "@/context/WishlistContext";
import TopLoadingBar from "@/components/ui/TopLoadingBar";
import AnalyticsConsent from "@/components/layout/AnalyticsConsent";
import { getPublicSettings } from "@/lib/siteSettings.server";
import { absoluteUrl, getSiteUrl } from "@/lib/siteUrl";

const syne = Syne({ subsets: ["latin"], variable: "--font-syne", weight: ["400", "500", "600", "700", "800"], display: "swap" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", weight: ["300", "400", "500", "600", "700", "800"], display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicSettings();
  const siteUrl = getSiteUrl();
  const siteName = settings.site_name;
  const title = `${siteName} — ${settings.site_tagline}`;
  const ogImage = absoluteUrl(settings.og_image_url || "/og-image.svg");
  const icon = settings.favicon_url || "/brand/lampsi-mark.png";

  return {
    title: { default: title, template: `%s | ${siteName}` },
    description: settings.meta_description,
    metadataBase: new URL(siteUrl),
    keywords: ["Ghana fashion", "online shopping Ghana", "Accra fashion", "clothing Ghana", siteName],
    openGraph: {
      siteName,
      type: "website",
      locale: "en_GH",
      url: siteUrl,
      title,
      description: settings.meta_description,
      images: [{ url: ogImage, width: 1200, height: 630, alt: `${siteName} fashion store` }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: settings.meta_description,
      images: [ogImage],
      ...(settings.twitter_handle ? { site: settings.twitter_handle } : {}),
    },
    robots: { index: true, follow: true },
    icons: { icon, apple: icon },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${syne.variable} ${manrope.variable}`}>
      <body>
        <Suspense fallback={null}><TopLoadingBar /></Suspense>
        <CartProvider><WishlistProvider>{children}</WishlistProvider></CartProvider>
        <AnalyticsConsent />
      </body>
    </html>
  );
}
