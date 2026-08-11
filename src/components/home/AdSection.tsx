"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ExternalLink } from "lucide-react";

interface Ad {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  ctaText: string;
  targetUrl: string;
  sponsorName: string;
}

export default function AdSection() {
  const [ads, setAds] = useState<Ad[]>([]);

  useEffect(() => {
    fetch("/api/ads")
      .then((r) => r.json())
      .then(({ ads: a }) => setAds(a ?? []))
      .catch(() => {});
  }, []);

  if (ads.length === 0) return null;

  return (
    <section className="bg-white border-t border-gray-100 py-8">
      <div className="container-store">
        <div className="flex items-center justify-between mb-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-gray-400">
            Sponsored
          </p>
        </div>

        <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:overflow-visible">
          {ads.map((ad) => (
            <a
              key={ad.id}
              href={ad.targetUrl}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="group relative w-72 flex-shrink-0 cursor-pointer overflow-hidden border border-gray-100 bg-gray-50 transition-[border-color,box-shadow] duration-300 hover:border-gray-300 hover:shadow-lg sm:w-auto"
            >
              {/* Image */}
              <div className="relative h-44 overflow-hidden bg-gray-200">
                <Image
                  src={ad.imageUrl}
                  alt={ad.title}
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                  sizes="(max-width: 640px) 288px, (max-width: 1024px) 50vw, 33vw"
                />
                {/* Sponsor badge */}
                <span className="absolute top-2 right-2 bg-black/60 backdrop-blur-sm text-white text-[9px] font-bold uppercase tracking-wider px-2 py-1">
                  {ad.sponsorName}
                </span>
              </div>

              {/* Content */}
              <div className="p-4">
                <h3 className="font-black text-sm text-gray-900 mb-1 group-hover:text-brand-pink transition-colors" style={{ fontFamily: "var(--font-syne)" }}>
                  {ad.title}
                </h3>
                {ad.subtitle && (
                  <p className="text-xs text-gray-500 mb-3 line-clamp-2">{ad.subtitle}</p>
                )}
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-brand-black group-hover:text-brand-pink transition-colors">
                  {ad.ctaText}
                  <ExternalLink size={10} />
                </span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
