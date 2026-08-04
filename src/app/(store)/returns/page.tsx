import { Metadata } from "next";

export const metadata: Metadata = { title: "Returns & Refunds" };

export default function ReturnsPage() {
  return (
    <div className="container-store py-12 max-w-3xl mx-auto">
      <h1 className="section-heading mb-6">Returns & Refunds</h1>
      <div className="space-y-6 text-sm text-gray-600 leading-relaxed">
        <p className="text-base text-gray-800">
          We want you to love your LAMPSI purchase. If you&apos;re not completely
          satisfied, here&apos;s how our returns process works.
        </p>
        {[
          { title: "Return Window", body: "You have 7 days from delivery to initiate a return. Items must be unworn, unwashed, and in original condition with all tags attached." },
          { title: "Non-Returnable Items", body: "Underwear, swimwear, and earrings cannot be returned for hygiene reasons. Sale items (marked 'FINAL SALE') are not eligible for return." },
          { title: "How to Return", body: "1. Contact us via WhatsApp or email with your order number and reason.\n2. We will arrange a collection if you're in Accra, or provide a drop-off address.\n3. Refund is processed within 3–5 business days after we receive the item." },
          { title: "Refund Method", body: "Refunds are issued through the payment method used for the order within 5 business days of receiving the return." },
          { title: "Exchanges", body: "We can exchange for a different size or colour, subject to stock availability. Contact us within 7 days of receiving your order." },
        ].map(({ title, body }) => (
          <section key={title}>
            <h2 className="font-black text-base text-brand-black uppercase tracking-widest mb-2">{title}</h2>
            <p className="whitespace-pre-line">{body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
