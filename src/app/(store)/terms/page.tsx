import { Metadata } from "next";
export const metadata: Metadata = { title: "Terms of Service" };
export default function TermsPage() {
  return (
    <div className="container-store py-12 max-w-3xl mx-auto">
      <h1 className="section-heading mb-6">Terms of Service</h1>
      <div className="space-y-4 text-sm text-gray-600 leading-relaxed">
        <p>By using LAMPSI, you agree to these terms. Please read them carefully.</p>
        {[
          ["1. Use of Site", "This site is for personal, non-commercial use. You may not reproduce, distribute, or create derivative works from LAMPSI content without permission."],
          ["2. Orders & Payment", "All prices are in Ghana Cedis (GHS). Orders are confirmed upon successful payment. We reserve the right to cancel orders in the event of pricing errors or stock issues."],
          ["3. Delivery", "Delivery times are estimates and may vary. LAMPSI is not liable for delays caused by third-party couriers or circumstances beyond our control."],
          ["4. Returns", "Returns are subject to our Returns & Refunds policy. By purchasing, you agree to these terms."],
          ["5. Accuracy", "We strive to ensure product descriptions and images are accurate but do not guarantee they are error-free. Contact us if you receive something that doesn't match your order."],
          ["6. Limitation of Liability", "LAMPSI's liability is limited to the value of the item purchased. We are not liable for indirect or consequential losses."],
          ["7. Changes", "We may update these terms at any time. Continued use of the site constitutes acceptance of updated terms."],
          ["8. Contact", "Questions? hello@lampsi.com"],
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
