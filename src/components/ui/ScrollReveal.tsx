"use client";

import { useEffect, useRef } from "react";

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  from?: "bottom" | "fade";
  stagger?: boolean;
}

export default function ScrollReveal({
  children,
  className,
  delay = 0,
  from = "bottom",
  stagger = false,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.dataset.revealReady = "true";
      el.dataset.revealVisible = "true";
      return;
    }

    // Resolve the starting state synchronously, in the same mutation batch as
    // revealReady. Setting ready alone would paint one frame fully visible and
    // then hide it, so below-the-fold blocks flashed before animating in.
    const rect = el.getBoundingClientRect();
    const alreadyInView = rect.top < window.innerHeight * 0.94 && rect.bottom > 0;
    el.dataset.revealVisible = alreadyInView ? "true" : "false";
    el.dataset.revealReady = "true";

    if (alreadyInView) return;

    // Reveal once. Re-running on every pass made content vanish and flash
    // back in while scrolling up, which reads as a glitch rather than polish.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.dataset.revealVisible = "true";
        observer.unobserve(el);
      },
      { rootMargin: "-6% 0px -8%", threshold: 0.08 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`scroll-reveal ${stagger ? "scroll-reveal-stagger" : ""} ${className ?? ""}`}
      data-reveal-from={from}
      data-reveal-ready="false"
      data-reveal-visible="true"
      style={{ "--reveal-delay": `${delay}s` } as React.CSSProperties}
    >
      {children}
    </div>
  );
}
