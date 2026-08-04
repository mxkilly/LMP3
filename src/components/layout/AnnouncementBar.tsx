"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useReducedMotion } from "motion/react";

interface Announcement { id: string; message: string; link: string; }

const FALLBACK: Announcement[] = [
  { id: "delivery", message: "FREE DELIVERY on orders over GH₵300", link: "/shipping" },
  { id: "first-order", message: "Use code LAMPSI10 for 10% off your first order", link: "/shop" },
  { id: "drops", message: "New drops every Friday — Don’t miss out", link: "/shop" },
  { id: "payments", message: "Pay on delivery available across Ghana", link: "/shipping" },
];

export default function AnnouncementBar() {
  const [items, setItems] = useState<Announcement[]>(FALLBACK);
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(true);
  const [autoplayMs, setAutoplayMs] = useState(5_000);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const controller = new AbortController();
    async function loadAnnouncements() {
      try {
        const response = await fetch("/api/announcements", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("Unable to load announcements");
        const data = await response.json() as { announcements?: Announcement[]; autoplayMs?: number };
        if (data.announcements?.length) setItems(data.announcements);
        if (typeof data.autoplayMs === "number") setAutoplayMs(data.autoplayMs);
      } catch {
        // Keep the delivery message available while the CMS is unavailable.
      }
    }
    void loadAnnouncements();
    return () => controller.abort();
  }, []);

  useEffect(() => setIndex((current) => current % items.length), [items.length]);
  useEffect(() => {
    if (reducedMotion || items.length < 2 || !visible) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % items.length), autoplayMs);
    return () => window.clearInterval(timer);
  }, [autoplayMs, items.length, reducedMotion, visible]);

  if (!visible || items.length === 0) return null;
  const item = items[index];

  return (
    <div className="relative bg-brand-pink px-4 py-2.5 text-white" role="region" aria-label="Store announcements">
      <div className="container-store flex items-center justify-center gap-4 text-[11px] font-bold uppercase tracking-[0.1em] sm:text-xs">
        <button type="button" onClick={() => setIndex((current) => (current - 1 + items.length) % items.length)} className="hidden items-center opacity-70 transition-opacity hover:opacity-100 sm:flex" aria-label="Previous announcement"><ChevronLeft size={14} /></button>
        <Link href={item.link.startsWith("/") ? item.link : "/shop"} className="min-w-0 text-center tracking-widest hover:underline">{item.message}</Link>
        <button type="button" onClick={() => setIndex((current) => (current + 1) % items.length)} className="hidden items-center opacity-70 transition-opacity hover:opacity-100 sm:flex" aria-label="Next announcement"><ChevronRight size={14} /></button>
      </div>
      <button type="button" onClick={() => setVisible(false)} className="absolute right-4 top-1/2 -translate-y-1/2 opacity-70 transition-opacity hover:opacity-100" aria-label="Dismiss announcements"><X size={14} /></button>
    </div>
  );
}
