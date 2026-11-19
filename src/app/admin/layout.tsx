import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AdminNotificationsProvider } from "@/components/admin/AdminNotifications";
import { requireAdmin } from "@/lib/auth";
import { adminLoginRedirect, isPublicAdminPath } from "@/lib/adminRouteAccess";

export const metadata: Metadata = {
  title: "Administration",
  robots: { index: false, follow: false, noarchive: true },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const requestPath = (await headers()).get("x-lampsi-pathname") || "/admin";

  if (!isPublicAdminPath(requestPath)) {
    let authenticated = false;
    try {
      authenticated = (await requireAdmin()).ok;
    } catch {
      authenticated = false;
    }
    if (!authenticated) redirect(adminLoginRedirect(requestPath));
  }

  return (
    <AdminNotificationsProvider>
      <div className="min-h-screen bg-gray-50">{children}</div>
    </AdminNotificationsProvider>
  );
}
