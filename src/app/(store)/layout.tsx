import { redirect } from "next/navigation";
import { headers } from "next/headers";
import AnnouncementBar from "@/components/layout/AnnouncementBar";
import Header from "@/components/layout/Header";
import { DepartmentProvider } from "@/components/layout/DepartmentContext";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import SupportWidget from "@/components/layout/SupportWidget";
import BackToTop from "@/components/layout/BackToTop";
import AdSection from "@/components/home/AdSection";
import TrustBadges from "@/components/home/TrustBadges";
import CartNotificationGlobal from "@/components/ui/CartNotificationGlobal";
import AiAssistant from "@/components/ai/AiAssistant";
import { prisma } from "@/lib/prisma";
import { getAiPublicConfig } from "@/lib/ai/settings.server";
import { getStorefrontNavigation } from "@/lib/categoryData";
import { buildStorefrontNavigation } from "@/lib/storefrontNavigation";
import { getSession } from "@/lib/auth";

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
  let aiConfig: Awaited<ReturnType<typeof getAiPublicConfig>> | null = null;
  let signedInCustomer = false;

  try {
    const [row, storefrontNavigation, storefrontAiConfig, session] = await Promise.all([
      prisma.siteSetting.findUnique({ where: { key: "maintenance_mode" } }),
      getStorefrontNavigation(),
      getAiPublicConfig(),
      getSession(),
    ]);
    maintenanceMode = row?.value === "true";
    navigation = storefrontNavigation;
    aiConfig = storefrontAiConfig;
    signedInCustomer = Boolean(session?.userId);
  } catch {
    // DB unavailable — allow through
  }

  if (maintenanceMode && !MAINTENANCE_PUBLIC_PATHS.has(requestPath)) redirect("/maintenance");

  return (
    <div className="flex min-h-screen flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Header categories={navigation} />
      <main className="flex-1 pt-16 pb-16 lg:pb-0">
        <AnnouncementBar />
        <DepartmentProvider categories={navigation}>{children}</DepartmentProvider>
      </main>
      <AdSection />
      <TrustBadges />
      <Footer />
      <MobileNav />
      <SupportWidget hideOnMobile={Boolean(aiConfig?.enabled)} />
      {aiConfig?.enabled && (
        <AiAssistant
          config={{
            ...aiConfig,
            styleProfileManageUrl: signedInCustomer ? "/account/style-preferences" : null,
          }}
        />
      )}
      <BackToTop />
      <CartNotificationGlobal />
    </div>
  );
}
