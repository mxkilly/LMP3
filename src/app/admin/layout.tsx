import type { Metadata } from "next";
import { AdminNotificationsProvider } from "@/components/admin/AdminNotifications";

export const metadata: Metadata = {
  title: "Administration",
  robots: { index: false, follow: false, noarchive: true },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminNotificationsProvider>
      <div className="min-h-screen bg-gray-50">{children}</div>
    </AdminNotificationsProvider>
  );
}
