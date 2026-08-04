import { Metadata } from "next";
import { Truck } from "lucide-react";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Shipping & Delivery" };

export const dynamic = "force-dynamic";

async function getDeliverySettings() {
  const map: Record<string, number> = {
    delivery_standard: 25,
    delivery_express: 50,
    delivery_pickup: 0,
    free_delivery_threshold: 300,
  };

  try {
    const rows = await prisma.siteSetting.findMany({
      where: { key: { in: ["delivery_standard", "delivery_express", "delivery_pickup", "free_delivery_threshold"] } },
    });
    for (const row of rows) {
      const n = parseFloat(row.value);
      if (!isNaN(n)) map[row.key] = n;
    }
  } catch {
    // Keep the storefront available with safe defaults during setup or a DB outage.
  }

  return map;
}

export default async function ShippingPage() {
  const fees = await getDeliverySettings();

  const formatFee = (val: number) => (val === 0 ? "FREE" : `GH₵${val}`);

  const deliveryOptions = [
    {
      name: "Standard Delivery",
      time: "2–5 business days",
      price: formatFee(fees.delivery_standard),
      note: "All regions",
    },
    {
      name: "Express Delivery (Accra)",
      time: "Same day / Next day",
      price: formatFee(fees.delivery_express),
      note: "Accra Metro only",
    },
    {
      name: "Pickup",
      time: "Same day",
      price: formatFee(fees.delivery_pickup),
      note: "East Legon, Accra",
    },
  ];

  return (
    <div className="container-store py-12 max-w-3xl mx-auto">
      <h1 className="section-heading mb-6">Shipping & Delivery</h1>
      <div className="space-y-8 text-sm text-gray-600 leading-relaxed">
        <section>
          <h2 className="font-black text-base text-brand-black uppercase tracking-widest mb-3">
            Delivery Options
          </h2>
          <div className="space-y-3">
            {deliveryOptions.map((d) => (
              <div key={d.name} className="flex items-start gap-4 border border-gray-200 p-4">
                <Truck size={18} className="text-brand-gold mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <p className="font-bold text-gray-800">{d.name}</p>
                  <p>{d.time} · {d.note}</p>
                </div>
                <span className="font-bold text-brand-black">{d.price}</span>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="font-black text-base text-brand-black uppercase tracking-widest mb-3">
            Free Delivery
          </h2>
          <p>
            Orders above <strong>GH₵{fees.free_delivery_threshold}</strong> qualify for free standard
            delivery to any region in Ghana.
          </p>
        </section>

        <section>
          <h2 className="font-black text-base text-brand-black uppercase tracking-widest mb-3">
            Delivery Regions
          </h2>
          <p className="mb-2">We deliver to all 16 regions:</p>
          <ul className="grid grid-cols-2 gap-1 list-disc pl-5">
            {[
              "Greater Accra", "Ashanti", "Western", "Central", "Eastern",
              "Northern", "Upper East", "Upper West", "Volta", "Brong-Ahafo",
              "Savannah", "Bono East", "Ahafo", "North East", "Oti", "Western North",
            ].map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="font-black text-base text-brand-black uppercase tracking-widest mb-3">
            Order Processing
          </h2>
          <p>
            Orders placed before 2pm are processed same day. Orders after 2pm
            are processed the next business day. We do not ship on Sundays.
          </p>
        </section>
      </div>
    </div>
  );
}
