"use client";

import { useEffect, useState } from "react";
import { ChevronUp } from "lucide-react";
import { backToTopScrollBehavior } from "@/lib/backToTop";

const SHOW_AFTER_PX = 560;

export default function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const updateVisibility = () => setVisible(window.scrollY >= SHOW_AFTER_PX);
    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });
    return () => window.removeEventListener("scroll", updateVisibility);
  }, []);

  if (!visible) return null;

  function scrollToTop() {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    window.scrollTo({
      top: 0,
      behavior: backToTopScrollBehavior(prefersReducedMotion),
    });
  }

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Back to top"
      className="fixed bottom-52 right-4 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-black/10 bg-white text-brand-black shadow-[0_5px_18px_rgba(0,0,0,0.16)] transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-[0_7px_22px_rgba(0,0,0,0.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black focus-visible:ring-offset-2 peer-data-[floating-control-open=true]:hidden lg:bottom-36"
    >
      <ChevronUp size={20} aria-hidden="true" />
    </button>
  );
}
