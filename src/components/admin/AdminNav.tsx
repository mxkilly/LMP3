"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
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
  Menu,
  X,
  Scale,
  Bot,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/admin/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/admin/products", icon: Package, label: "Products" },
  { href: "/admin/categories", icon: Grid, label: "Categories" },
  { href: "/admin/orders", icon: ShoppingCart, label: "Orders" },
  { href: "/admin/analytics", icon: TrendingUp, label: "Analytics" },
  { href: "/admin/ai-assistant", icon: Bot, label: "AI Assistant" },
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
  { href: "/admin/settings/legal", icon: Scale, label: "Legal & Policies" },
  { href: "/admin/settings", icon: Settings, label: "Settings" },
  { href: "/admin/system", icon: ServerCog, label: "System Status" },
];

function NavigationPanel({ pathname, onNavigate, onLogout }: {
  pathname: string;
  onNavigate?: () => void;
  onLogout: () => void;
}) {
  return (
    <div className="flex min-h-full min-w-0 flex-col bg-brand-black text-white">
      <div className="border-b border-white/10 px-6 py-5">
        <Image src="/brand/lampsi-logo.png" alt="LAMPSI" width={150} height={50} className="h-8 w-auto" priority />
        <p className="text-xs uppercase tracking-widest text-gray-400">Admin</p>
      </div>
      <nav className="flex-1 py-4" aria-label="Admin navigation">
        {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
          const active = href === "/admin/settings"
            ? pathname === href
            : pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              className={`flex min-h-11 min-w-0 items-center gap-3 px-6 py-3 text-sm transition-colors ${active ? "bg-white/10 font-semibold text-white" : "text-gray-400 hover:bg-white/5 hover:text-white"}`}
            >
              <Icon size={16} />{label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-4">
        <button onClick={onLogout} className="flex w-full items-center gap-3 px-2 py-2 text-sm text-gray-400 transition-colors hover:text-white">
          <LogOut size={16} />Sign Out
        </button>
        <Link href="/" onClick={onNavigate} className="mt-1 block px-2 text-xs text-gray-500 hover:text-gray-300">← View Store</Link>
      </div>
    </div>
  );
}

export default function AdminNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setMobileOpen(false);
    router.push("/admin/login");
  }

  return (
    <>
      <aside className="sticky top-0 hidden h-dvh w-56 flex-shrink-0 lg:block">
        <NavigationPanel pathname={pathname} onLogout={handleLogout} />
      </aside>

      <header className="admin-mobile-header fixed inset-x-0 top-0 z-40 flex h-16 max-w-full items-center gap-2 border-b border-white/10 bg-brand-black px-3 text-white lg:hidden">
        <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
          <Dialog.Trigger asChild>
            <button type="button" className="-ml-1 inline-flex h-11 w-11 flex-shrink-0 items-center justify-center text-white hover:text-brand-pink" aria-label="Open admin navigation" aria-expanded={mobileOpen}>
              <Menu size={24} />
            </button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 data-[state=open]:animate-in data-[state=closed]:animate-out" />
            <Dialog.Content className="fixed inset-y-0 left-0 z-50 w-72 max-w-[88vw] overflow-y-auto overscroll-contain bg-brand-black shadow-xl focus:outline-none data-[state=open]:animate-slide-in">
              <Dialog.Title className="sr-only">Admin navigation</Dialog.Title>
              <Dialog.Description className="sr-only">Navigate between LAMPSI administration pages.</Dialog.Description>
              <Dialog.Close asChild>
                <button type="button" className="absolute right-3 top-3 z-10 p-2 text-gray-300 hover:text-white" aria-label="Close admin navigation"><X size={20} /></button>
              </Dialog.Close>
              <NavigationPanel pathname={pathname} onNavigate={() => setMobileOpen(false)} onLogout={handleLogout} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <div className="flex min-w-0 items-center gap-3">
          <Image src="/brand/lampsi-logo.png" alt="LAMPSI" width={130} height={44} className="h-7 w-auto" priority />
          <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Admin</span>
        </div>
      </header>
    </>
  );
}
