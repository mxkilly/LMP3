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

    const observer = new IntersectionObserver(
      ([entry]) => {
        el.dataset.revealVisible = entry.isIntersecting ? "true" : "false";
      },
      { rootMargin: "-6% 0px -8%", threshold: 0.08 }
    );
    el.dataset.revealReady = "true";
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
