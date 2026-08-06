import type { Metadata } from "next";
import { getPublicSettings } from "@/lib/siteSettings.server";

export const metadata: Metadata = { title: "Terms of Service", alternates: { canonical: "/terms" } };
export const dynamic = "force-dynamic";

function legalDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-GH", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

export default async function TermsPage() {
  const settings = await getPublicSettings();
  const contact = settings.contact_email || "the Contact page";
  const sections = [
    ["1. Store Use", `This website is provided by ${settings.site_name} for lawful personal shopping and account management. Do not interfere with site security, scrape private data, or misuse customer or administrator functions.`],
    ["2. Products and Pricing", "Product descriptions, availability and pricing may change. The server recalculates prices, delivery fees, discounts and gift-card amounts when an order is submitted. We may correct clear errors before fulfilment and will contact the customer when an order cannot be fulfilled."],
    ["3. Orders and Payment", "Submitting checkout creates an order request subject to stock and fraud checks. A pay-on-delivery order is not marked paid until payment is recorded. Online payment methods appear only when they are configured and enabled."],
    ["4. Delivery", "Delivery dates are estimates rather than guarantees. Customers must provide an accurate phone number and delivery address and should inspect delivered parcels promptly."],
    ["5. Cancellations, Returns and Refunds", "Eligibility depends on order status, item condition and the published Returns & Refunds policy. A customer request is not approved until the store confirms it. Approved refunds are returned through an appropriate method and may require processing time."],
    ["6. Accounts", "Customers are responsible for protecting their login credentials. The store may suspend accounts or orders connected to fraud, abuse, chargebacks, or attempts to bypass purchase limits."],
    ["7. Liability", "Nothing in these terms excludes rights that cannot lawfully be excluded. To the extent permitted, the store is not responsible for indirect loss arising from use of the website or delays outside its reasonable control."],
    ["8. Changes and Contact", `These terms may be updated with a new review date. Questions can be sent through ${contact}.`],
  ];
  return (
    <div className="container-store mx-auto max-w-3xl py-12">
      <h1 className="section-heading mb-6">Terms of Service</h1>
      <div className="space-y-4 text-sm leading-relaxed text-gray-600">
        <p>Last reviewed: {legalDate(settings.legal_last_updated)}</p>
        <p>By using this store or placing an order, you agree to these terms and the linked privacy, delivery and returns policies.</p>
        {sections.map(([title, body]) => (
          <section key={title}>
            <h2 className="mb-1 text-sm font-black uppercase tracking-widest text-brand-black">{title}</h2>
            <p>{body}</p>
          </section>
        ))}
        <p className="border-l-2 border-amber-400 bg-amber-50 p-3 text-xs text-amber-800">These terms are an operational template and should be reviewed by a qualified adviser for the store&apos;s actual business practices and jurisdiction.</p>
      </div>
    </div>
  );
}
