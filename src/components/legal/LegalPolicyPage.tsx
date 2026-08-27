import Link from "next/link";
import { Building2, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import LegalPolicyContent from "@/components/legal/LegalPolicyContent";
import { normalizeWhatsAppNumber } from "@/lib/publicSettings";
import type { LegalPolicyPageData } from "@/lib/legalPolicies.server";

function formatDate(value: Date): string {
  return value.toLocaleDateString("en-GH", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function LegalPolicyPage({ policy }: { policy: LegalPolicyPageData }) {
  const contacts = policy.contacts;
  const whatsapp = normalizeWhatsAppNumber(contacts.contact_whatsapp);
  const businessName = contacts.legal_business_name || policy.siteName;
  const hasDistinctLegalBusinessName = Boolean(
    contacts.legal_business_name && contacts.legal_business_name.toLocaleLowerCase() !== policy.siteName.toLocaleLowerCase()
  );
  const contactItems = [
    contacts.contact_email ? { label: "Customer support email", value: contacts.contact_email, href: `mailto:${contacts.contact_email}`, icon: Mail } : null,
    contacts.privacy_contact_email ? { label: "Privacy contact email", value: contacts.privacy_contact_email, href: `mailto:${contacts.privacy_contact_email}`, icon: Mail } : null,
    contacts.contact_phone ? { label: "Customer support phone", value: contacts.contact_phone, href: `tel:${contacts.contact_phone.replace(/[^+\d]/g, "")}`, icon: Phone } : null,
    whatsapp ? { label: "WhatsApp", value: `+${whatsapp}`, href: `https://wa.me/${whatsapp}`, icon: MessageCircle } : null,
    contacts.contact_address ? { label: "Business address", value: contacts.contact_address, href: "", icon: MapPin } : null,
    contacts.returns_address && contacts.returns_address !== contacts.contact_address
      ? { label: "Returns address / instructions", value: contacts.returns_address, href: "", icon: MapPin }
      : null,
  ].filter(Boolean) as Array<{ label: string; value: string; href: string; icon: typeof Mail }>;

  return (
    <article className="container-store mx-auto max-w-4xl py-10 sm:py-14">
      <header className="border-b border-gray-200 pb-8">
        <p className="mb-3 text-[11px] font-black uppercase tracking-[0.22em] text-brand-gold-dark">Legal &amp; Policies</p>
        <h1 className="font-display text-3xl font-black tracking-tight text-brand-black sm:text-4xl">{policy.title}</h1>
        <p className="mt-4 max-w-3xl text-sm leading-6 text-gray-600">{policy.description}</p>
        <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2 text-xs text-gray-500">
          <div className="flex gap-2"><dt className="font-bold text-gray-700">Effective:</dt><dd>{formatDate(policy.effectiveDate)}</dd></div>
          <div className="flex gap-2"><dt className="font-bold text-gray-700">Last updated:</dt><dd>{formatDate(policy.lastUpdated)}</dd></div>
        </dl>
      </header>

      <div className="py-8 sm:py-10">
        <LegalPolicyContent content={policy.content} />
      </div>

      <section className="border border-gray-200 bg-gray-50 p-5 sm:p-6" aria-labelledby="legal-contact-heading">
        <div className="flex items-start gap-3">
          <Building2 className="mt-0.5 shrink-0 text-brand-gold-dark" size={20} aria-hidden="true" />
          <div>
            <h2 id="legal-contact-heading" className="font-display text-lg font-black text-brand-black">Business &amp; Contact Information</h2>
            <p className="mt-1 text-sm text-gray-600"><strong>{businessName}</strong>{hasDistinctLegalBusinessName ? `, trading as ${policy.siteName}` : ""}</p>
            {contacts.legal_registration_details && <p className="mt-1 text-sm text-gray-600">{contacts.legal_registration_details}</p>}
          </div>
        </div>

        {contactItems.length > 0 ? (
          <dl className="mt-5 grid gap-3 sm:grid-cols-2">
            {contactItems.map(({ label, value, href, icon: Icon }) => (
              <div key={label} className="flex min-w-0 items-start gap-3 border-t border-gray-200 pt-3">
                <Icon size={16} className="mt-0.5 shrink-0 text-gray-500" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="text-[10px] font-black uppercase tracking-wider text-gray-500">{label}</dt>
                  <dd className="mt-1 break-words text-sm font-semibold text-brand-black">
                    {href ? <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel={href.startsWith("http") ? "noopener noreferrer" : undefined} className="underline decoration-gray-300 underline-offset-4 hover:decoration-brand-gold">{value}</a> : value}
                  </dd>
                </div>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-4 text-sm text-gray-600">Use our <Link href="/contact" className="font-bold underline underline-offset-4">Contact &amp; Support page</Link> for the currently available support methods.</p>
        )}

        <p className="mt-5 border-t border-gray-200 pt-4 text-xs text-gray-500">
          For an order question, include the order number but never send a card PIN, CVV, online-banking password or mobile-money PIN.
        </p>
      </section>
    </article>
  );
}
