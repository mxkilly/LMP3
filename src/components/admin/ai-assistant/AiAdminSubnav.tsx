"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, LayoutDashboard, MessageSquareText, Settings2, UserRoundCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";

const ITEMS: Array<{ href: string; label: string; icon: LucideIcon; exact?: boolean }> = [
  { href: "/admin/ai-assistant", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/ai-assistant/conversations", label: "Conversations", icon: MessageSquareText },
  { href: "/admin/ai-assistant/handoffs", label: "Handoffs", icon: UserRoundCheck },
  { href: "/admin/ai-assistant/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/ai-assistant/settings", label: "Settings", icon: Settings2 },
];

export default function AiAdminSubnav() {
  const pathname = usePathname();

  return (
    <nav className="-mx-4 overflow-x-auto border-b border-gray-200 bg-white px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:border" aria-label="AI Assistant administration">
      <div className="flex min-w-max">
        {ITEMS.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-12 items-center gap-2 border-b-2 px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-black sm:px-4 ${active ? "border-brand-pink text-brand-black" : "border-transparent text-gray-500 hover:border-gray-300 hover:text-brand-black"}`}
            >
              <Icon size={15} aria-hidden="true" />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
