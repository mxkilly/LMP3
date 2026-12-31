"use client";

import { useEffect, useState } from "react";
import { getImageProps } from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { usePublicSettings } from "@/hooks/usePublicSettings";
import { shouldOptimizeHeroImage } from "@/lib/heroBanners";
import ShopLook, { type LookSlide } from "./ShopLook";

interface BannerSlide {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  mobileImageUrl: string | null;
  link: string | null;
  ctaText: string;
  secondaryLink: string | null;
  secondaryCtaText: string | null;
}

const FALLBACK_SLIDES: BannerSlide[] = [
  {
    id: "new-season", title: "New Season\nDropping Now", subtitle: "Bold styles for bold Ghanaians.",
    ctaText: "Shop Women", link: "/category/women", secondaryCtaText: "Shop Men", secondaryLink: "/category/men",
    imageUrl: "https://images.unsplash.com/photo-1469334031218-e382a71b716b?w=1400&h=780&fit=crop&auto=format&q=80", mobileImageUrl: null,
  },
  {
    id: "trending", title: "Trending\nnow", subtitle: "Find a new favourite for the weekend.",
    ctaText: "Shop Trending", link: "/shop?isTrending=true", secondaryCtaText: "Shop Sale", secondaryLink: "/shop?sale=true",
    imageUrl: "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1400&h=780&fit=crop&auto=format&q=80", mobileImageUrl: null,
  },
  {
    id: "heritage", title: "The fabric\nedit", subtitle: "Choose a fabric for your next look.",
    ctaText: "Shop fabrics", link: "/category/ankara", secondaryCtaText: "Shop all", secondaryLink: "/shop",
    imageUrl: "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=1400&h=780&fit=crop&auto=format&q=80", mobileImageUrl: null,
  },
];

function safeHref(href: string | null): string {
  return href && (href.startsWith("/") || href.startsWith("https://")) ? href : "/shop";
}

function HeroSlidePicture({ item, priority }: { item: BannerSlide; priority: boolean }) {
  const common = {
    alt: "",
    fill: true,
    priority,
    loading: priority ? "eager" as const : "lazy" as const,
    className: "object-cover object-top",
    sizes: "100vw",
  };
  const { props: desktop } = getImageProps({
    ...common,
    src: item.imageUrl,
    unoptimized: !shouldOptimizeHeroImage(item.imageUrl),
  });
  const mobile = item.mobileImageUrl ? getImageProps({
    ...common,
    src: item.mobileImageUrl,
    unoptimized: !shouldOptimizeHeroImage(item.mobileImageUrl),
  }).props : null;

  return (
    <picture>
      {mobile && <source media="(max-width: 639px)" srcSet={mobile.srcSet || mobile.src} />}
      <img {...desktop} alt="" />
    </picture>
  );
}

export default function HeroBanner({ looks }: { looks: LookSlide[] }) {
  const settings = usePublicSettings();
  const [slides, setSlides] = useState<BannerSlide[]>(looks.length ? [] : FALLBACK_SLIDES);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [autoplayMs, setAutoplayMs] = useState(5_500);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const controller = new AbortController();
    async function loadBanners() {
      try {
        const response = await fetch("/api/banners", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("Unable to load banners");
        const data = await response.json() as { banners?: BannerSlide[]; autoplayMs?: number };
        if (data.banners?.length) setSlides(data.banners);
        if (typeof data.autoplayMs === "number") setAutoplayMs(data.autoplayMs);
      } catch {
        // The curated fallback keeps the storefront usable if content is temporarily unavailable.
      }
    }
    void loadBanners();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => setPageVisible(!document.hidden);
    onVisibilityChange();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  useEffect(() => {
    setActive((current) => slides.length ? current % slides.length : 0);
  }, [slides.length]);

  useEffect(() => {
    if (reducedMotion || paused || !pageVisible || slides.length < 2) return;
    const timer = window.setInterval(() => setActive((current) => (current + 1) % slides.length), autoplayMs);
    return () => window.clearInterval(timer);
  }, [autoplayMs, pageVisible, paused, reducedMotion, slides.length]);

  const slide = slides[active];
  if (!slides.length && looks.length) return <ShopLook looks={looks} />;
  if (!slide) return null;

  return (
    <section
      className="relative h-[64svh] min-h-[430px] max-h-[760px] overflow-hidden bg-brand-black md:h-[60svh] lg:h-[70svh]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Featured collections"
    >
      <AnimatePresence initial={false}>
        <motion.div
          key={slide.id}
          className="absolute inset-0"
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.7 }}
        >
          <HeroSlidePicture item={slide} priority={active === 0} />
          <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-black/10" />
          <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/70 to-transparent" />
        </motion.div>
      </AnimatePresence>

      <div className="relative z-10 container-store flex h-full flex-col justify-center">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={slide.id}
            initial={reducedMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -12 }}
            transition={{ duration: reducedMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-2xl"
          >
            <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.38em] text-brand-pink">{settings.site_name} GH — Featured drop</p>
            <h1 className="whitespace-pre-line break-words text-[clamp(1.5rem,6.6vw,4.4rem)] font-black uppercase leading-[1.05] tracking-tight text-white">{slide.title}</h1>
            {slide.subtitle && <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/75 sm:text-base">{slide.subtitle}</p>}
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={safeHref(slide.link)} className="btn-pink px-8 py-3.5 text-xs sm:text-sm">{slide.ctaText}</Link>
              {slide.secondaryLink && slide.secondaryCtaText && (
                <Link href={safeHref(slide.secondaryLink)} className="btn-sweep btn-sweep-left border-2 border-white px-8 py-3.5 text-xs font-bold uppercase tracking-widest text-white sm:text-sm">
                  {slide.secondaryCtaText}
                </Link>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {slides.length > 1 && (
        <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 gap-1">
          {slides.map((item, index) => (
            <button key={item.id} type="button" onClick={() => setActive(index)} className="group flex h-11 w-11 items-center justify-center" aria-label={`Show slide ${index + 1}: ${item.title}`} aria-current={index === active}>
              <span className={`h-1 transition-[width,background-color] ${index === active ? "w-10 bg-brand-pink" : "w-3 bg-white/60 group-hover:bg-white"}`} aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
