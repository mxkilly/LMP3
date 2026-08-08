import { redirect } from "next/navigation";
import AnnouncementBar from "@/components/layout/AnnouncementBar";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import SupportWidget from "@/components/layout/SupportWidget";
import AdSection from "@/components/home/AdSection";
import CartNotificationGlobal from "@/components/ui/CartNotificationGlobal";
import { prisma } from "@/lib/prisma";
import { getStorefrontNavigation } from "@/lib/categoryData";
import { buildStorefrontNavigation } from "@/lib/storefrontNavigation";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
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

  if (maintenanceMode) redirect("/maintenance");

  return (
    <div className="flex min-h-screen flex-col">
      <Header categories={navigation} />
      <main className="flex-1 pt-16 pb-16 lg:pb-0">
        <AnnouncementBar />
        {children}
      </main>
      <AdSection />
      <Footer />
      <MobileNav />
      <SupportWidget />
      <CartNotificationGlobal />
    </div>
  );
}
