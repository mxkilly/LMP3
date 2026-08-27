import { redirect } from "next/navigation";
import { headers } from "next/headers";
import AnnouncementBar from "@/components/layout/AnnouncementBar";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import SupportWidget from "@/components/layout/SupportWidget";
import AdSection from "@/components/home/AdSection";
import TrustBadges from "@/components/home/TrustBadges";
import CartNotificationGlobal from "@/components/ui/CartNotificationGlobal";
import { prisma } from "@/lib/prisma";
import { getStorefrontNavigation } from "@/lib/categoryData";
import { buildStorefrontNavigation } from "@/lib/storefrontNavigation";

const MAINTENANCE_PUBLIC_PATHS = new Set([
  "/terms",
  "/delivery-policy",
  "/refund-cancellation-policy",
  "/privacy-policy",
  "/shipping",
  "/returns",
  "/privacy",
]);

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const requestPath = ((await headers()).get("x-lampsi-pathname") || "").replace(/\/+$/, "") || "/";
  let maintenanceMode = false;
  let navigation = buildStorefrontNavigation([]);

  try {
    const [row, storefrontNavigation] = await Promise.all([
      prisma.siteSetting.findUnique({ where: { key: "maintenance_mode" } }),
      getStorefrontNavigation(),
    ]);
    maintenanceMode = row?.value === "true";
    navigation = storefrontNavigation;
  } catch {
    // DB unavailable — allow through
  }

  if (maintenanceMode && !MAINTENANCE_PUBLIC_PATHS.has(requestPath)) redirect("/maintenance");

  return (
    <div className="flex min-h-screen flex-col">
      <Header categories={navigation} />
      <main className="flex-1 pt-16 pb-16 lg:pb-0">
        <AnnouncementBar />
        {children}
      </main>
      <AdSection />
      <TrustBadges />
      <Footer />
      <MobileNav />
      <SupportWidget />
      <CartNotificationGlobal />
    </div>
  );
}
