import type { Metadata } from "next";
import { getPublicSettings } from "@/lib/siteSettings.server";

export const metadata: Metadata = {
  title: "Privacy Policy",
  alternates: { canonical: "/privacy" },
};
export const dynamic = "force-dynamic";

function legalDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-GH", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

export default async function PrivacyPage() {
  const settings = await getPublicSettings();
  const privacyContact = settings.contact_email || settings.contact_phone || "the contact methods on our Contact page";
  const sections = [
    ["Data We Collect", "We may collect your name, email address, phone number, delivery address, account details, order history, support messages, and the payment method category used for an order. This release does not collect card credentials because online card checkout is disabled. If a payment provider is enabled in a later release, its own secure payment page and privacy terms will apply."],
    ["How We Use Your Data", "We use information to create and manage accounts, process and deliver orders, prevent fraud, provide customer support, handle returns, send transactional updates, and improve the store. Marketing messages are sent only where consent has been recorded."],
    ["Data Sharing", "We do not sell customer information. We may share the minimum information needed with hosting, database, email, messaging, analytics, payment, and delivery service providers that support store operations."],
    ["Cookies and Local Storage", "Essential cookies are used for authentication and security. Browser storage may be used for cart and wishlist functions. Optional analytics should only be enabled after the store has configured the required consent and privacy disclosures."],
    ["Retention and Security", "Information is retained only as long as reasonably needed for orders, accounting, dispute handling, security, and legal obligations. Administrative access is restricted and credentials are stored using one-way password hashing."],
    ["Your Choices", `You can request access, correction, deletion, or withdrawal of marketing consent by contacting ${privacyContact}. Some records may need to be retained for legitimate business or legal reasons.`],
    ["Contact", settings.contact_email ? `Privacy questions can be sent to ${settings.contact_email}.` : "Use the current contact information on the Contact page for privacy questions."],
  ];

  return (
    <div className="container-store mx-auto max-w-3xl py-12">
      <h1 className="section-heading mb-6">Privacy Policy</h1>
      <div className="space-y-4 text-sm leading-relaxed text-gray-600">
        <p>Last reviewed: {legalDate(settings.legal_last_updated)}</p>
        <p>{settings.site_name} is committed to handling personal information responsibly. This policy describes the information used by this online store and the choices available to customers.</p>
        {sections.map(([title, body]) => (
          <section key={title}>
            <h2 className="mb-1 text-sm font-black uppercase tracking-widest text-brand-black">{title}</h2>
            <p>{body}</p>
          </section>
        ))}
        <p className="border-l-2 border-amber-400 bg-amber-50 p-3 text-xs text-amber-800">
          Store operators should have this policy reviewed for their actual services, retention practices and applicable Ghanaian legal obligations before relying on it as legal advice.
        </p>
      </div>
    </div>
  );
}
