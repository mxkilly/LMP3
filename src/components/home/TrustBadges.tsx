"use client";

import { Truck, RotateCcw, Shield, Headphones } from "lucide-react";
import { motion } from "motion/react";

const BADGES = [
  {
    icon: Truck,
    title: "Nation-wide Delivery",
    desc: "All 16 regions covered. Fast & reliable.",
  },
  {
    icon: RotateCcw,
    title: "Easy Returns",
    desc: "7-day hassle-free returns policy.",
  },
  {
    icon: Shield,
    title: "Flexible Payment",
    desc: "Cash or MoMo when your order arrives.",
  },
  {
    icon: Headphones,
    title: "24/7 Support",
    desc: "Chat us on WhatsApp anytime.",
  },
];

export default function TrustBadges() {
  return (
    <section className="bg-brand-cream border-y border-brand-gold/20 py-8">
      <div className="container-store grid grid-cols-2 gap-6 sm:grid-cols-4">
        {BADGES.map(({ icon: Icon, title, desc }, i) => (
          <motion.div
            key={title}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-20px" }}
            transition={{ duration: 0.4, delay: i * 0.08 }}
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
