"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Grid,
  ShoppingCart,
  ImageIcon,
  Tag,
  BarChart3,
  TrendingUp,
  Bell,
  LogOut,
  Users,
  Settings,
  Link2,
  Megaphone,
  Phone,
  Star,
  Gift,
  Mail,
  UserPlus,
  ServerCog,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/admin/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/admin/products", icon: Package, label: "Products" },
  { href: "/admin/categories", icon: Grid, label: "Categories" },
  { href: "/admin/orders", icon: ShoppingCart, label: "Orders" },
  { href: "/admin/analytics", icon: TrendingUp, label: "Analytics" },
  { href: "/admin/customers", icon: Users, label: "Customers" },
  { href: "/admin/register", icon: UserPlus, label: "Administrators" },
  { href: "/admin/discounts", icon: Tag, label: "Discounts" },
  { href: "/admin/gift-cards", icon: Gift, label: "Gift Cards" },
  { href: "/admin/banners", icon: ImageIcon, label: "Banners" },
  { href: "/admin/inventory", icon: BarChart3, label: "Inventory" },
  { href: "/admin/stock-notifications", icon: Bell, label: "Back-in-Stock" },
  { href: "/admin/reviews", icon: Star, label: "Reviews" },
  { href: "/admin/ads", icon: Megaphone, label: "Ad Placements" },
  { href: "/admin/footer-links", icon: Link2, label: "Footer Links" },
  { href: "/admin/phone-signups", icon: Phone, label: "Phone Signups" },
  { href: "/admin/email-signups", icon: Mail, label: "Email Subscribers" },
  { href: "/admin/settings", icon: Settings, label: "Settings" },
  { href: "/admin/system", icon: ServerCog, label: "System Status" },
];

export default function AdminNav() {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
  }

  return (
    <aside className="w-56 bg-brand-black text-white flex flex-col min-h-screen flex-shrink-0">
      <div className="px-6 py-5 border-b border-white/10">
        <Image src="/brand/lampsi-logo.png" alt="LAMPSI" width={150} height={50} className="h-8 w-auto" priority />
        <p className="text-xs text-gray-400 uppercase tracking-widest">
          Admin
        </p>
      </div>

      <nav className="flex-1 py-4">
        {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
          const active = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-6 py-3 text-sm transition-colors ${
                active
                  ? "bg-white/10 text-white font-semibold"
                  : "text-gray-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <Icon size={16} />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-2 py-2 text-sm text-gray-400 hover:text-white transition-colors w-full"
        >
          <LogOut size={16} />
          Sign Out
        </button>
        <Link
          href="/"
          className="block mt-1 text-xs text-gray-500 hover:text-gray-300 px-2"
        >
          ← View Store
        </Link>
      </div>
    </aside>
  );
}
