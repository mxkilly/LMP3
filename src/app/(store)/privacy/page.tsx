import { Metadata } from "next";
export const metadata: Metadata = { title: "Privacy Policy" };
export default function PrivacyPage() {
  return (
    <div className="container-store py-12 max-w-3xl mx-auto">
      <h1 className="section-heading mb-6">Privacy Policy</h1>
      <div className="space-y-4 text-sm text-gray-600 leading-relaxed">
        <p>Last updated: {new Date().toLocaleDateString("en-GH", { year: "numeric", month: "long", day: "numeric" })}</p>
        <p>LAMPSI (&quot;we&quot;, &quot;our&quot;, or &quot;us&quot;) is committed to protecting your personal information. This policy explains how we collect, use, and safeguard your data.</p>
        {[["Data We Collect", "Name, email, phone number, delivery address, payment method type (not card numbers), and order history."],
          ["How We Use Your Data", "To process orders, send delivery updates, improve our services, and (with consent) send marketing updates."],
          ["Data Sharing", "We do not sell your data. We share data only with delivery partners and payment processors as needed to fulfill your order."],
          ["Cookies", "We use essential cookies for cart functionality and analytics cookies (anonymised) to improve our website."],
          ["Your Rights", "You can request access, correction, or deletion of your data by emailing hello@lampsi.com."],
          ["Contact", "For privacy queries: hello@lampsi.com or WhatsApp: +233 24 400 0000."],
        ].map(([title, body]) => (
          <section key={title}>
            <h2 className="font-black text-sm text-brand-black uppercase tracking-widest mb-1">{title}</h2>
            <p>{body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
