"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronDown } from "lucide-react";
import SocialHoverCard from "@/components/ui/SocialHoverCard";
import {
  CardBadge, CashBadge,
} from "@/components/ui/PaymentBadge";

interface FooterLink { id: string; label: string; href: string; section: string; }

const FALLBACK_LINKS: FooterLink[] = [
  { id: "h1", label: "Contact Us",        href: "/contact",        section: "help" },
  { id: "h2", label: "Shipping Info",     href: "/shipping",       section: "help" },
  { id: "h3", label: "Returns & Refunds", href: "/returns",        section: "help" },
  { id: "h4", label: "Track Order",       href: "/account/orders", section: "help" },
  { id: "c1", label: "About LAMPSI",      href: "/about",          section: "company" },
  { id: "c2", label: "Privacy Policy",    href: "/privacy",        section: "company" },
  { id: "c3", label: "Terms of Service",  href: "/terms",          section: "company" },
];

const SHOP_LINKS = [
  { label: "New Arrivals", href: "/shop?sort=newest" },
  { label: "Women",        href: "/category/women" },
  { label: "Men",          href: "/category/men" },
  { label: "Curve+",       href: "/category/curve-plus" },
  { label: "Shoes",        href: "/category/shoes" },
  { label: "Sale",         href: "/category/sale" },
];

export default function Footer() {
  const [links, setLinks]               = useState<FooterLink[]>(FALLBACK_LINKS);
  const [showLinks, setShowLinks]   = useState(false);
  const [showPayment, setShowPayment] = useState(false);

  useEffect(() => {
    fetch("/api/footer-links")
      .then((r) => r.json())
      .then(({ links: l }) => { if (l?.length) setLinks(l); })
      .catch(() => {});
    fetch("/api/settings")
      .then((r) => r.json())
      .then(({ settings: s }) => { if (s?.footer_show_payment_badges === "true") setShowPayment(true); })
      .catch(() => {});
  }, []);

  const helpLinks    = links.filter((l) => l.section === "help");
  const companyLinks = links.filter((l) => l.section === "company");

  return (
    <footer className="bg-brand-black text-white">

      {/* Top section: brand + social card */}
      <div className="container-store pt-8 pb-5 flex flex-col sm:flex-row sm:items-center gap-6">
        <div className="flex-1">
          <Link href="/" className="inline-block" aria-label="LAMPSI home">
            <Image src="/brand/lampsi-logo.png" alt="LAMPSI" width={230} height={77} className="mb-3 h-12 w-auto" />
          </Link>
          <p className="text-gray-500 text-xs leading-relaxed mb-4 max-w-[220px]">
            Ghana&apos;s premium fashion drop. Bold styles, nation-wide delivery.
          </p>
          <SocialHoverCard />
        </div>

        {/* Site links toggle button — entire SHOP/HELP/COMPANY hidden by default */}
        <div className="flex flex-col items-start sm:items-end gap-3">
          <button
            type="button"
            onClick={() => setShowLinks((v) => !v)}
            aria-expanded={showLinks}
            className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.25em] text-brand-gold/70 hover:text-brand-gold transition-colors cursor-pointer group"
          >
            Site Links
            <ChevronDown
              size={11}
              className={`transition-transform duration-300 ${showLinks ? "rotate-180" : ""}`}
            />
          </button>
        </div>
      </div>

      {/* Nav columns — hidden by default, revealed on toggle */}
      <div
        className="overflow-hidden transition-all duration-500 ease-in-out"
        style={{ maxHeight: showLinks ? 400 : 0, opacity: showLinks ? 1 : 0 }}
        aria-hidden={!showLinks}
      >
        <div className="container-store pb-8 grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-3">
          {/* Shop */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-3 text-brand-gold">Shop</p>
            <ul className="space-y-2">
              {SHOP_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-xs text-gray-500 hover:text-white transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Help */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-3 text-brand-gold">Help</p>
            <ul className="space-y-2">
              {helpLinks.map((l) => (
                <li key={l.id}>
                  <Link href={l.href} className="text-xs text-gray-500 hover:text-white transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-3 text-brand-gold">Company</p>
            <ul className="space-y-2">
              {companyLinks.map((l) => (
                <li key={l.id}>
                  <Link href={l.href} className="text-xs text-gray-500 hover:text-white transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/admin" className="text-xs text-gray-500 hover:text-white transition-colors">
                  Admin
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-white/8">
        <div className="container-store py-4 flex items-center justify-between gap-3">
          <Image src="/brand/lampsi-mark.png" alt="" width={32} height={32} className="h-7 w-7 opacity-70" />
          {showPayment && (
            <div className="flex flex-wrap gap-1.5">
              {process.env.NEXT_PUBLIC_PAYSTACK_ENABLED === "true" && <CardBadge />}
              <CashBadge />
            </div>
          )}
          <p className="text-[10px] text-gray-500 ml-auto">
            © {new Date().getFullYear()} LAMPSI GH. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
