import type { Metadata } from "next";
import { Truck } from "lucide-react";
import { getPublicSettings } from "@/lib/siteSettings.server";
import { settingNumber } from "@/lib/publicSettings";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Shipping & Delivery", alternates: { canonical: "/shipping" } };
export const dynamic = "force-dynamic";

export default async function ShippingPage() {
  const settings = await getPublicSettings();
  const fees = {
    standard: settingNumber(settings.delivery_standard, 25, { min: 0 }),
    express: settingNumber(settings.delivery_express, 50, { min: 0 }),
    pickup: settingNumber(settings.delivery_pickup, 0, { min: 0 }),
    freeThreshold: settingNumber(settings.free_delivery_threshold, 300, { min: 0 }),
  };
  const pickupNote = settings.contact_address || "Pickup address is shared after confirmation";
  const deliveryOptions = [
    { name: "Standard Delivery", time: settings.delivery_standard_estimate, price: fees.standard, note: "Available regions are confirmed at checkout" },
    { name: "Express Delivery", time: settings.delivery_express_estimate, price: fees.express, note: "Availability depends on the delivery address" },
    { name: "Pickup", time: settings.pickup_instructions, price: fees.pickup, note: pickupNote },
  ];

  return (
    <div className="container-store mx-auto max-w-3xl py-12">
      <h1 className="section-heading mb-6">Shipping & Delivery</h1>
      <div className="space-y-8 text-sm leading-relaxed text-gray-600">
        <section>
          <h2 className="mb-3 text-base font-black uppercase tracking-widest text-brand-black">Delivery Options</h2>
          <div className="space-y-3">
            {deliveryOptions.map((option) => (
              <div key={option.name} className="flex items-start gap-4 border border-gray-200 p-4">
                <Truck size={18} className="mt-0.5 flex-shrink-0 text-brand-gold" />
                <div className="flex-1"><p className="font-bold text-gray-800">{option.name}</p><p>{option.time} · {option.note}</p></div>
                <span className="font-bold text-brand-black">{option.price === 0 ? "FREE" : formatPrice(option.price)}</span>
              </div>
            ))}
          </div>
        </section>
        <section>
          <h2 className="mb-3 text-base font-black uppercase tracking-widest text-brand-black">Free Standard Delivery</h2>
          <p>{fees.freeThreshold > 0 ? <>Eligible orders with a merchandise subtotal of at least <strong>{formatPrice(fees.freeThreshold)}</strong> receive free standard delivery. Eligibility is based on the merchandise subtotal before coupons and gift-card credit; the checkout server makes the final calculation.</> : "No free-delivery threshold is currently configured."}</p>
        </section>
        <section>
          <h2 className="mb-3 text-base font-black uppercase tracking-widest text-brand-black">Processing and Tracking</h2>
          <p>Processing and delivery estimates begin after the order is accepted. A secure tracking link is included in the confirmation email when email delivery is configured. Delivery estimates can change because of stock checks, address clarification, weekends, holidays, courier capacity or events outside the store&apos;s control.</p>
        </section>
        <section>
          <h2 className="mb-3 text-base font-black uppercase tracking-widest text-brand-black">Address Accuracy</h2>
          <p>Customers should provide a reachable phone number, complete street or landmark information, city and region. Extra delivery costs caused by an incorrect or changed address may require approval before dispatch.</p>
        </section>
      </div>
    </div>
  );
}
