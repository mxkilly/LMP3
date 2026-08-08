import { redirect } from "next/navigation";
import AnnouncementBar from "@/components/layout/AnnouncementBar";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import SupportWidget from "@/components/layout/SupportWidget";
import AdSection from "@/components/home/AdSection";
import CartNotificationGlobal from "@/components/ui/CartNotificationGlobal";
import { prisma } from "@/lib/prisma";
import { getActiveCategoryTree } from "@/lib/categoryData";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  let maintenanceMode = false;
  let categories: Awaited<ReturnType<typeof getActiveCategoryTree>> = [];

  try {
    const [row, categoryTree] = await Promise.all([
      prisma.siteSetting.findUnique({ where: { key: "maintenance_mode" } }),
      getActiveCategoryTree(),
    ]);
    maintenanceMode = row?.value === "true";
    categories = categoryTree;
  } catch {
    // DB unavailable — allow through
  }

  if (maintenanceMode) redirect("/maintenance");

  return (
    <div className="flex min-h-screen flex-col">
      <Header categories={categories} />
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
