"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronDown } from "lucide-react";
import SocialHoverCard from "@/components/ui/SocialHoverCard";
import { CardBadge, CashBadge } from "@/components/ui/PaymentBadge";
import { usePublicSettings } from "@/hooks/usePublicSettings";
import { settingBoolean } from "@/lib/publicSettings";

interface FooterLink { id: string; label: string; href: string; section: string; }

const FALLBACK_LINKS: FooterLink[] = [
  { id: "h1", label: "Contact Us", href: "/contact", section: "help" },
  { id: "h4", label: "Track Order", href: "/track/search", section: "help" },
  { id: "c1", label: "About Us", href: "/about", section: "company" },
];

const LEGAL_LINKS = [
  { label: "Terms of Service", href: "/terms" },
  { label: "Delivery Policy", href: "/delivery-policy" },
  { label: "Refund & Cancellation", href: "/refund-cancellation-policy" },
  { label: "Privacy Policy", href: "/privacy-policy" },
] as const;

const LEGAL_PATHS = new Set(["/terms", "/delivery-policy", "/refund-cancellation-policy", "/privacy-policy", "/shipping", "/returns", "/privacy"]);

const SHOP_LINKS = [
  { label: "New Arrivals", href: "/shop?sort=newest" },
  { label: "Women", href: "/category/women" },
  { label: "Men", href: "/category/men" },
  { label: "Curve+", href: "/category/curve-plus" },
  { label: "Shoes", href: "/category/shoes" },
  { label: "Sale", href: "/category/sale" },
];

export default function Footer() {
  const settings = usePublicSettings();
  const [links, setLinks] = useState<FooterLink[]>(FALLBACK_LINKS);
  const [showLinks, setShowLinks] = useState(false);

  useEffect(() => {
    fetch("/api/footer-links")
      .then((response) => response.json())
      .then(({ links: nextLinks }) => {
        if (Array.isArray(nextLinks) && nextLinks.length > 0) setLinks(nextLinks);
      })
      .catch(() => {});
  }, []);

  const helpLinks = links.filter((link) => link.section === "help" && !LEGAL_PATHS.has(link.href));
  const companyLinks = links.filter((link) => link.section === "company" && !LEGAL_PATHS.has(link.href));
  const showPayment = settingBoolean(settings.footer_show_payment_badges, false);
  const showSocial = settingBoolean(settings.footer_show_social, true);
  const logo = settings.logo_dark_url || settings.logo_url || "/brand/lampsi-logo.png";
  const mark = settings.favicon_url || "/brand/lampsi-mark.png";
  const legalIdentity = settings.legal_business_name || settings.site_name;

  return (
    <footer className="bg-brand-black text-white">
      <div className="container-store flex flex-col gap-2 pb-3 pt-5 sm:flex-row sm:items-center sm:gap-6 sm:pb-5 sm:pt-8">
        <div className="flex-1">
          <Link href="/" className="inline-block" aria-label={`${settings.site_name} home`}>
            <Image src={logo} alt={settings.site_name} width={230} height={77} className="mb-1 h-10 w-auto object-contain sm:mb-3 sm:h-12" unoptimized={logo.startsWith("http")} />
          </Link>
          <p className="mb-2 max-w-[260px] text-xs leading-relaxed text-gray-400 sm:mb-4">{settings.site_tagline}</p>
          {showSocial && <SocialHoverCard />}
        </div>

        <button
          type="button"
          onClick={() => setShowLinks((value) => !value)}
          aria-expanded={showLinks}
          className="group flex min-h-8 cursor-pointer items-center gap-2 self-start text-[10px] font-bold uppercase tracking-[0.25em] text-brand-gold/70 transition-colors hover:text-brand-gold sm:min-h-0 sm:self-auto"
        >
          Site Links
          <ChevronDown size={11} className={`transition-transform duration-300 ${showLinks ? "rotate-180" : ""}`} />
        </button>
      </div>

      <nav className="border-y border-white/10" aria-label="Legal policies">
        <ul className="container-store grid grid-cols-2 gap-x-4 gap-y-2 py-2 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-x-7 sm:py-4">
          {LEGAL_LINKS.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className="text-[11px] font-semibold text-gray-300 underline decoration-white/20 underline-offset-4 transition-colors hover:text-white hover:decoration-brand-gold">
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="overflow-hidden transition-[max-height,opacity] duration-500 ease-in-out" style={{ maxHeight: showLinks ? 420 : 0, opacity: showLinks ? 1 : 0 }} aria-hidden={!showLinks} inert={!showLinks}>
        <div className="container-store grid grid-cols-2 gap-x-6 gap-y-6 pb-8 md:grid-cols-3">
          {[
            { title: "Shop", links: SHOP_LINKS.map((link) => ({ ...link, id: link.href })) },
            { title: "Help", links: helpLinks },
            { title: "Company", links: companyLinks },
          ].map((column) => (
            <div key={column.title}>
              <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-brand-gold">{column.title}</p>
              <ul className="space-y-2">
                {column.links.map((link) => (
                  <li key={link.id}>
                    <Link href={link.href} className="text-xs text-gray-400 transition-colors hover:text-white">{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-store flex flex-col items-center justify-between gap-1 py-2 sm:flex-row sm:gap-3 sm:py-4">
          <Image src={mark} alt="" width={32} height={32} className="h-6 w-6 object-contain opacity-70 sm:h-7 sm:w-7" unoptimized={mark.startsWith("http")} />
          {showPayment && (
            <div className="flex flex-wrap gap-1.5">
              {process.env.NEXT_PUBLIC_PAYSTACK_ENABLED === "true" && <CardBadge />}
              <CashBadge />
            </div>
          )}
          <p className="text-center text-[10px] text-gray-400 sm:ml-auto sm:text-right">© {new Date().getFullYear()} {legalIdentity}. All Rights Reserved.</p>
        </div>
      </div>
    </footer>
  );
}
