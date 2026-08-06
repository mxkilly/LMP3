import type { Metadata } from "next";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { getPublicSettings } from "@/lib/siteSettings.server";
import { normalizeWhatsAppNumber } from "@/lib/publicSettings";

export const metadata: Metadata = {
  title: "Contact & Support",
  description: "Contact our customer support team for order, delivery, return and product assistance.",
  alternates: { canonical: "/contact" },
};

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const settings = await getPublicSettings();
  const whatsapp = normalizeWhatsAppNumber(
    settings.contact_whatsapp || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER
  );
  const cards = [
    whatsapp
      ? {
          label: "WhatsApp",
          value: `+${whatsapp}`,
          note: settings.contact_hours,
          href: `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hi ${settings.site_name}, I need help.`)}`,
          icon: MessageCircle,
          iconClass: "bg-green-100 text-green-600",
        }
      : null,
    settings.contact_email
      ? {
          label: "Email",
          value: settings.contact_email,
          note: "Include your order number when asking about an order.",
          href: `mailto:${settings.contact_email}`,
          icon: Mail,
          iconClass: "bg-brand-gold/10 text-brand-gold-dark",
        }
      : null,
    settings.contact_phone
      ? {
          label: "Phone",
          value: settings.contact_phone,
          note: settings.contact_hours,
          href: `tel:${settings.contact_phone.replace(/[^+\d]/g, "")}`,
          icon: Phone,
          iconClass: "bg-gray-100 text-gray-600",
        }
      : null,
    settings.contact_address
      ? {
          label: "Business / Pickup Address",
          value: settings.contact_address,
          note: "Confirm pickup arrangements before visiting.",
          href: "",
          icon: MapPin,
          iconClass: "bg-gray-100 text-gray-600",
        }
      : null,
  ].filter(Boolean) as Array<{
    label: string;
    value: string;
    note: string;
    href: string;
    icon: typeof MessageCircle;
    iconClass: string;
  }>;

  return (
    <div className="container-store mx-auto max-w-4xl py-12">
      <h1 className="section-heading mb-2">Contact & Support</h1>
      <p className="mb-10 text-gray-500">
        {settings.contact_hours || "Use one of the available contact methods below."}
      </p>

      <div className="grid gap-8 sm:grid-cols-2">
        <div className="space-y-5">
          {cards.length > 0 ? (
            cards.map(({ label, value, note, href, icon: Icon, iconClass }) => {
              const content = (
                <>
                  <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full ${iconClass}`}>
                    <Icon size={20} />
                  </div>
                  <div>
                    <p className="font-bold">{label}</p>
                    <p className="text-sm text-gray-600">{value}</p>
                    {note && <p className="mt-1 text-xs text-gray-400">{note}</p>}
                  </div>
                </>
              );
              return href ? (
                <a key={label} href={href} target={href.startsWith("http") ? "_blank" : undefined} rel={href.startsWith("http") ? "noopener noreferrer" : undefined} className="flex items-start gap-4 border border-gray-200 p-5 transition-colors hover:border-brand-gold">
                  {content}
                </a>
              ) : (
                <div key={label} className="flex items-start gap-4 border border-gray-200 p-5">{content}</div>
              );
            })
          ) : (
            <div className="border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
              Contact details have not been published yet. An administrator can add them under <strong>Admin → Settings → Business Contact & Legal</strong>.
            </div>
          )}
        </div>

        <div id="faq">
          <h2 className="mb-5 text-lg font-black uppercase tracking-widest">FAQs</h2>
          <div className="space-y-4">
            {[
              { q: "How long does delivery take?", a: "Delivery estimates and prices are shown on the Shipping & Delivery page and again at checkout." },
              { q: "What payment methods do you accept?", a: "The checkout page only displays payment methods currently enabled for the store. Pay-on-delivery remains available unless the store changes that policy." },
              { q: "Can I request a return or cancellation?", a: "Signed-in customers can open an eligible order from Account → Orders and submit a cancellation or return request. Requests are reviewed before approval." },
              { q: "How do I track my order?", a: "Use the secure tracking link in your confirmation email or open Account → Orders after signing in." },
              { q: "Do you deliver outside Ghana?", a: "Available delivery regions are shown during checkout. Contact support before ordering if your destination is not listed." },
            ].map(({ q, a }) => (
              <details key={q} className="group rounded-sm border border-gray-200">
                <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold">
                  {q}<span className="text-gray-400 transition-transform group-open:rotate-180">▾</span>
                </summary>
                <p className="px-4 pb-4 text-sm text-gray-600">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
