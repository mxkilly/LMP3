"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import type { ProductImage } from "@/types";
import { nextGalleryIndex } from "@/lib/productGallery";

interface ProductGalleryProps {
  images: ProductImage[];
  productName: string;
  discountPercent?: number;
}

export default function ProductGallery({ images, productName, discountPercent = 0 }: ProductGalleryProps) {
  const [selected, setSelected] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const touchStart = useRef<number | null>(null);
  const safeIndex = Math.min(selected, Math.max(0, images.length - 1));
  const current = images[safeIndex];

  const move = useCallback((direction: -1 | 1) => {
    if (images.length < 2) return;
    setSelected((index) => nextGalleryIndex(index, images.length, direction));
  }, [images.length]);

  useEffect(() => {
    if (!lightboxOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "ArrowLeft") move(-1);
      if (event.key === "ArrowRight") move(1);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxOpen, move]);

  function beginSwipe(clientX: number) { touchStart.current = clientX; }
  function endSwipe(clientX: number) {
    if (touchStart.current === null) return;
    const distance = clientX - touchStart.current;
    touchStart.current = null;
    if (Math.abs(distance) > 45) move(distance > 0 ? -1 : 1);
  }

  if (!current) {
    return <div className="flex aspect-[3/4] items-center justify-center bg-gray-100 text-xs font-black uppercase tracking-[0.3em] text-gray-300">LAMPSI</div>;
  }

  return (
    <div className="min-w-0 space-y-3">
      <div
        className="group relative aspect-[3/4] touch-pan-y overflow-hidden bg-gray-100"
        onTouchStart={(event) => beginSwipe(event.touches[0].clientX)}
        onTouchEnd={(event) => endSwipe(event.changedTouches[0].clientX)}
      >
        <Image key={current.id} src={current.url} alt={current.alt || productName} fill priority quality={90} className="animate-fade-in object-contain transition-transform duration-500 group-hover:scale-[1.02]" sizes="(max-width: 768px) 100vw, 50vw" />
        {discountPercent > 0 && <span className="badge-sale absolute left-3 top-3 px-3 py-1 text-sm">-{discountPercent}% OFF</span>}
        <button type="button" onClick={() => setLightboxOpen(true)} className="absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-black" aria-label={`Open image ${safeIndex + 1} of ${images.length} in lightbox`}><Expand size={17} /></button>
        {images.length > 1 && (
          <>
            <button type="button" onClick={() => move(-1)} className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-black shadow-sm transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100" aria-label="Previous product image"><ChevronLeft size={20} /></button>
            <button type="button" onClick={() => move(1)} className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-black shadow-sm transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100" aria-label="Next product image"><ChevronRight size={20} /></button>
            <span className="absolute bottom-3 left-3 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-white">{safeIndex + 1} / {images.length}</span>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide" aria-label="Product images">
          {images.map((image, index) => (
            <button key={image.id} type="button" onClick={() => setSelected(index)} aria-current={safeIndex === index} aria-label={`Show image ${index + 1} of ${images.length}`} className="relative h-24 w-20 flex-shrink-0 overflow-hidden border-2 border-transparent transition-colors aria-current:border-brand-black">
              <Image src={image.url} alt="" fill quality={80} className="object-contain" sizes="80px" loading={index < 3 ? "eager" : "lazy"} />
            </button>
          ))}
        </div>
      )}

      <Dialog.Root open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="store-dialog-overlay fixed inset-0 z-[230] bg-black/90" />
          <Dialog.Content className="store-dialog-content fixed inset-0 z-[231] flex items-center justify-center p-4 focus:outline-none">
            <Dialog.Title className="sr-only">{productName} image gallery</Dialog.Title>
            <Dialog.Description className="sr-only">Image {safeIndex + 1} of {images.length}. Use the left and right arrow keys to navigate.</Dialog.Description>
            <Dialog.Close className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Close image gallery"><X size={22} /></Dialog.Close>
            <div className="relative h-[88vh] w-full max-w-4xl"><Image key={`lightbox-${current.id}`} src={current.url} alt={current.alt || productName} fill quality={90} className="animate-fade-in object-contain" sizes="100vw" /></div>
            {images.length > 1 && (
              <>
                <button type="button" onClick={() => move(-1)} className="absolute left-2 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Previous product image"><ChevronLeft /></button>
                <button type="button" onClick={() => move(1)} className="absolute right-2 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Next product image"><ChevronRight /></button>
                <span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white">{safeIndex + 1} / {images.length}</span>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
