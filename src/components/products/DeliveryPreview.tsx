"use client";

import { useState } from "react";
import Link from "next/link";
import { MapPin, ChevronDown } from "lucide-react";
import { GHANA_REGIONS, standardEstimate } from "@/lib/deliveryRegions";
import { calculateDeliveryFee } from "@/lib/commerceRules";
import { formatPrice } from "@/lib/utils";
import type { PublicSettings } from "@/lib/publicSettings";

export default function DeliveryPreview({ settings, subtotal, whatsapp }: {
  settings: PublicSettings; subtotal: number; whatsapp: string;
}) {
  const [region, setRegion] = useState("");
  const estimate = standardEstimate(region, settings);
  const fee = calculateDeliveryFee({
    subtotal, deliveryMethod: "standard", standardFee: Number(settings.delivery_standard),
    expressFee: Number(settings.delivery_express), pickupFee: Number(settings.delivery_pickup),
    freeDeliveryThreshold: Number(settings.free_delivery_threshold),
  });
  return (
    <details className="group">
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 py-3 marker:content-none">
        <MapPin size={20} className="shrink-0" aria-hidden="true" />
        <span className="flex-1">
          <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-gray-600">{estimate.regional ? `Delivery to ${region}` : "Standard delivery"}</span>
          <span className="mt-1 block text-sm font-semibold">{estimate.text}</span>
          <span className="mt-1 block text-xs underline underline-offset-4">{region ? "Change region" : "Check your region"}</span>
        </span>
        <ChevronDown className="group-open:rotate-180" size={17} aria-hidden="true" />
      </summary>
      <div className="space-y-3 bg-gray-50 p-4 text-sm">
        <label className="block text-xs font-bold">Delivery region
          <select className="mt-2 min-h-11 w-full border border-gray-300 bg-white px-3 text-base font-normal" value={region} onChange={e => setRegion(e.target.value)}>
            <option value="">Select a region</option>
            {GHANA_REGIONS.map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
        <div aria-live="polite" className="space-y-2">
          {region && !estimate.regional && <p className="text-xs text-gray-600">No separate estimate for {region} yet. The general delivery window is shown above.</p>}
          {Number.isFinite(fee) && <p className="flex justify-between gap-2">Standard for this selection <strong>{formatPrice(fee)}</strong></p>}
          <p className="text-xs leading-5 text-gray-600">Your full basket determines the final fee at checkout.</p>
        </div>
        <div className="flex flex-wrap gap-x-5 text-xs font-semibold underline underline-offset-4">
          <Link className="py-3" href="/delivery-policy">Delivery policy</Link>
          {region && <a className="py-3" href={whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Please confirm delivery to ${region} for ${window.location.href.split("?")[0]}`)}` : "/contact"}>Confirm with support</a>}
        </div>
      </div>
    </details>
  );
}
