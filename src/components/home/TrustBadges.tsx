"use client";

import { Truck, RotateCcw, Shield, Headphones } from "lucide-react";
import { motion } from "motion/react";
import { usePublicSettings } from "@/hooks/usePublicSettings";
import { normalizeWhatsAppNumber, settingNumber } from "@/lib/publicSettings";

export default function TrustBadges() {
  const settings = usePublicSettings();
  const returnDays = settingNumber(settings.returns_window_days, 14, { min: 14, max: 90 });
  const hasWhatsApp = Boolean(normalizeWhatsAppNumber(settings.contact_whatsapp || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER));
  const badges = [
    {
      icon: Truck,
      title: "Delivery Options",
      desc: settings.delivery_standard_estimate,
    },
    {
      icon: RotateCcw,
      title: "Traceable Returns",
      desc: `Return requests can be submitted within ${returnDays} day${returnDays === 1 ? "" : "s"} of delivery.`,
    },
    {
      icon: Shield,
      title: "Pay on Delivery",
      desc: settings.pay_on_delivery_instructions,
    },
    {
      icon: Headphones,
      title: "Order Support",
      desc: hasWhatsApp
        ? `WhatsApp support during ${settings.contact_hours}.`
        : "Use the Contact page for current support options.",
    },
  ];

  return (
    <section aria-label="Store service assurances" className="bg-brand-cream border-y border-brand-gold/20 py-8">
      <div className="container-store grid grid-cols-2 gap-6 sm:grid-cols-4">
        {badges.map(({ icon: Icon, title, desc }, index) => (
          <motion.div
            key={title}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-20px" }}
            transition={{ duration: 0.4, delay: index * 0.08 }}
            className="flex flex-col items-center text-center gap-2"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-gold/10">
              <Icon size={22} className="text-brand-gold" />
            </div>
            <p className="font-bold text-sm text-brand-black">{title}</p>
            <p className="text-xs text-gray-500">{desc}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
