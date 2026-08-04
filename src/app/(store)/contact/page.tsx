import { Metadata } from "next";
import { MessageCircle, Mail, Phone, MapPin } from "lucide-react";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Get in touch with LAMPSI — we're here to help.",
};

export default function ContactPage() {
  return (
    <div className="container-store py-12 max-w-4xl mx-auto">
      <h1 className="section-heading mb-2">Contact & Support</h1>
      <p className="text-gray-500 mb-10">
        We&apos;re here Monday – Saturday, 8am – 8pm GMT
      </p>

      <div className="grid sm:grid-cols-2 gap-8">
        {/* Contact options */}
        <div className="space-y-5">
          <a
            href="https://wa.me/233244000000"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-start gap-4 p-5 border border-gray-200 hover:border-green-400 transition-colors group"
          >
            <div className="h-10 w-10 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
              <MessageCircle size={20} className="text-green-600" />
            </div>
            <div>
              <p className="font-bold">WhatsApp (Fastest)</p>
              <p className="text-sm text-gray-500">+233 24 400 0000</p>
              <p className="text-xs text-green-600 mt-1 font-medium">
                Usually replies in under 30 minutes
              </p>
            </div>
          </a>

          <a
            href="mailto:hello@lampsi.com"
            className="flex items-start gap-4 p-5 border border-gray-200 hover:border-brand-gold transition-colors"
          >
            <div className="h-10 w-10 bg-brand-gold/10 rounded-full flex items-center justify-center flex-shrink-0">
              <Mail size={20} className="text-brand-gold" />
            </div>
            <div>
              <p className="font-bold">Email</p>
              <p className="text-sm text-gray-500">hello@lampsi.com</p>
              <p className="text-xs text-gray-400 mt-1">
                Response within 24 hours
              </p>
            </div>
          </a>

          <div className="flex items-start gap-4 p-5 border border-gray-200">
            <div className="h-10 w-10 bg-gray-100 rounded-full flex items-center justify-center flex-shrink-0">
              <Phone size={20} className="text-gray-500" />
            </div>
            <div>
              <p className="font-bold">Phone</p>
              <p className="text-sm text-gray-500">+233 24 400 0000</p>
              <p className="text-xs text-gray-400 mt-1">
                Mon – Sat, 9am – 6pm
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4 p-5 border border-gray-200">
            <div className="h-10 w-10 bg-gray-100 rounded-full flex items-center justify-center flex-shrink-0">
              <MapPin size={20} className="text-gray-500" />
            </div>
            <div>
              <p className="font-bold">Pickup Location</p>
              <p className="text-sm text-gray-500">
                East Legon, Accra (by appointment)
              </p>
            </div>
          </div>
        </div>

        {/* FAQ */}
        <div id="faq">
          <h2 className="font-black text-lg uppercase tracking-widest mb-5">
            FAQs
          </h2>
          <div className="space-y-4">
            {[
              {
                q: "How long does delivery take?",
                a: "Standard: 2-5 business days. Express Accra: same day or next day. Nationwide: 3-7 days.",
              },
              {
                q: "What payment methods do you accept?",
                a: "Cash or mobile money on delivery. Online card payments will appear at checkout only when enabled.",
              },
              {
                q: "Can I return an item?",
                a: "Yes! We accept returns within 7 days of delivery. Items must be unworn and have original tags attached.",
              },
              {
                q: "How do I track my order?",
                a: "Go to Account → Orders and enter your order number. You'll also receive updates via SMS/WhatsApp.",
              },
              {
                q: "Do you deliver outside Ghana?",
                a: "We currently deliver to all 16 regions within Ghana. International delivery is coming soon.",
              },
            ].map(({ q, a }) => (
              <details
                key={q}
                className="border border-gray-200 rounded-sm group"
              >
                <summary className="px-4 py-3 text-sm font-semibold cursor-pointer list-none flex items-center justify-between">
                  {q}
                  <span className="text-gray-400 group-open:rotate-180 transition-transform">
                    ▾
                  </span>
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
