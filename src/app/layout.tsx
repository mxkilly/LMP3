import type { Metadata } from "next";
import { Syne, Manrope } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { CartProvider } from "@/context/CartContext";
import { WishlistProvider } from "@/context/WishlistContext";
import { prisma } from "@/lib/prisma";
import TopLoadingBar from "@/components/ui/TopLoadingBar";

const syne = Syne({
  subsets: ["latin"],
  variable: "--font-syne",
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://lampsi.com";

const SEO_DEFAULTS = {
  site_name:        "LAMPSI",
  site_tagline:     "Ghana's Hottest Fashion Drop",
  meta_description: "Shop the latest trends in women's, men's, and kids' fashion. Fast delivery across Ghana. Pay with cash or MoMo on delivery. Free returns.",
  og_image_url:     "/og-image.svg",
  twitter_handle:   "",
};

export async function generateMetadata(): Promise<Metadata> {
  const seo = { ...SEO_DEFAULTS };
  try {
    const rows = await prisma.siteSetting.findMany({
      where: { key: { in: Object.keys(SEO_DEFAULTS) } },
    });
    for (const row of rows) {
      if (row.value && row.key in seo) {
        (seo as Record<string, string>)[row.key] = row.value;
      }
    }
  } catch {
    // DB unavailable at build time — use defaults
  }

  const siteName  = seo.site_name;
  const title     = `${siteName} — ${seo.site_tagline}`;
  const desc      = seo.meta_description;
  const ogImgPath = seo.og_image_url;
  const ogImage   = ogImgPath.startsWith("http") ? ogImgPath : `${SITE_URL}${ogImgPath}`;

  return {
    title: { default: title, template: `%s | ${siteName}` },
    description: desc,
    keywords: [
      "Ghana fashion", "online shopping Ghana", "Accra fashion",
      "women fashion Ghana", "buy clothes Ghana", "fast fashion Ghana",
      siteName, "trendy clothes Ghana", "GHS fashion",
    ],
    metadataBase: new URL(SITE_URL),
    openGraph: {
      siteName,
      type: "website",
      locale: "en_GH",
      url: SITE_URL,
      title,
      description: desc,
      images: [{ url: ogImage, width: 1200, height: 630, alt: `${siteName} — Ghana Fashion Store` }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: desc,
      images: [ogImage],
      ...(seo.twitter_handle ? { site: seo.twitter_handle } : {}),
    },
    robots: "index, follow",
    icons: {
      icon: "/brand/lampsi-mark.png",
      apple: "/brand/lampsi-mark.png",
    },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${syne.variable} ${manrope.variable}`}>
      <body>
        <Suspense fallback={null}>
          <TopLoadingBar />
        </Suspense>
        <CartProvider>
          <WishlistProvider>{children}</WishlistProvider>
        </CartProvider>
      </body>
    </html>
  );
}
