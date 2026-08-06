import type { Metadata } from "next";
import Link from "next/link";
import { getPublicSettings } from "@/lib/siteSettings.server";

export const metadata: Metadata = { title: "Returns & Refunds", alternates: { canonical: "/returns" } };
export const dynamic = "force-dynamic";

function legalDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-GH", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

export default async function ReturnsPage() {
  const settings = await getPublicSettings();
  const contact = settings.contact_email || settings.contact_phone || "the Contact page";
  const returnDestination = settings.returns_address || "the return location supplied after your request is approved";
  const windowDays = Number.parseInt(settings.returns_window_days, 10) || 7;
  const sections = [
    { title: "Request Window", body: `Submit a return request within ${windowDays} calendar day${windowDays === 1 ? "" : "s"} after delivery. The item must be unworn, unwashed, unused and returned with its original tags and packaging where applicable.` },
    { title: "Items That May Be Excluded", body: "For hygiene and safety, underwear, swimwear, earrings, opened cosmetics and personalised goods may be ineligible unless faulty. Items clearly marked final sale may also be excluded where permitted." },
    { title: "How to Request a Return", body: "Sign in, open Account → Orders, select the delivered order and submit a Return Request. Include the affected item, reason and useful details. The store will review the request before providing return instructions." },
    { title: "Return Destination", body: `Do not send an item without approval. Approved returns should be sent or delivered to ${returnDestination}.` },
    { title: "Refunds", body: `After an approved item is received and inspected, the store will confirm the outcome. ${settings.refund_processing_time}` },
    { title: "Exchanges", body: "An exchange depends on stock availability. Where the requested replacement is unavailable, the store may offer a refund, gift-card credit, or another agreed resolution." },
    { title: "Damaged or Incorrect Items", body: `Report a damaged, faulty or incorrect item promptly through ${contact} and include your order number plus clear photographs.` },
  ];

  return (
    <div className="container-store mx-auto max-w-3xl py-12">
      <h1 className="section-heading mb-6">Returns & Refunds</h1>
      <div className="space-y-6 text-sm leading-relaxed text-gray-600">
        <p>Last reviewed: {legalDate(settings.legal_last_updated)}</p>
        <p className="text-base text-gray-800">We want return requests to be clear, traceable and fair. Submitting a request does not automatically approve it.</p>
        {sections.map(({ title, body }) => (
          <section key={title}>
            <h2 className="mb-2 text-base font-black uppercase tracking-widest text-brand-black">{title}</h2>
            <p>{body}</p>
          </section>
        ))}
        <div className="flex flex-wrap gap-3 border-t border-gray-200 pt-5">
          <Link href="/account/orders" className="btn-primary px-5 py-2.5 text-sm">Open My Orders</Link>
          <Link href="/contact" className="btn-outline px-5 py-2.5 text-sm">Contact Support</Link>
        </div>
        <p className="text-xs text-gray-400">The store operator should review this policy for the products sold and applicable consumer-protection requirements.</p>
      </div>
    </div>
  );
}
