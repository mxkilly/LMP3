"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Download, Expand, X } from "lucide-react";
import type { ProductImage } from "@/types";
import { nextGalleryIndex } from "@/lib/productGallery";
import { isShareCancellation } from "@/lib/productShare";
import { productImageFilename } from "@/lib/productImageDelivery";

interface ProductGalleryProps {
  images: ProductImage[];
  productId: string;
  productName: string;
  discountPercent?: number;
}

export default function ProductGallery({ images, productId, productName, discountPercent = 0 }: ProductGalleryProps) {
  const [selected, setSelected] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [actionsVisible, setActionsVisible] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"" | "saving" | "downloaded" | "error">("");
  const touchStart = useRef<number | null>(null);
  const safeIndex = Math.min(selected, Math.max(0, images.length - 1));
  const current = images[safeIndex];
  const thumbnails = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rail = thumbnails.current;
    const thumb = rail?.children[safeIndex];
    if (!rail || !thumb) return;
    const frame = rail.getBoundingClientRect();
    const item = thumb.getBoundingClientRect();
    // Move only the thumbnail rail. Paging through a long gallery should
    // neither move the page nor leave the selected thumbnail off screen.
    rail.scrollBy({
      left: Math.min(0, item.left - frame.left) + Math.max(0, item.right - frame.right),
      top: Math.min(0, item.top - frame.top) + Math.max(0, item.bottom - frame.bottom),
    });
  }, [safeIndex]);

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

  function downloadVerifiedImage(blob: Blob, filename: string) {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
    setSaveStatus("downloaded");
  }

  async function saveCurrentPhoto() {
    if (!current || saveStatus === "saving") return;
    const endpoint = `/api/products/${encodeURIComponent(productId)}/images/${encodeURIComponent(current.id)}`;
    setSaveStatus("saving");
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      if (!response.ok) throw new Error("Image unavailable");
      const blob = await response.blob();
      if (blob.size === 0 || !blob.type.startsWith("image/")) throw new Error("Invalid image response");
      const filename = productImageFilename(productName, blob.type, safeIndex + 1);

      if (typeof navigator.share === "function" && typeof navigator.canShare === "function") {
        const file = new File([blob], filename, { type: blob.type });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: `${productName} — LAMPSI` });
          setSaveStatus("");
          return;
        }
      }
      downloadVerifiedImage(blob, filename);
    } catch (error) {
      if (isShareCancellation(error)) {
        setSaveStatus("");
        return;
      }
      setSaveStatus("error");
    }
  }

  if (!current) {
    return <div className="aspect-[3/4] bg-neutral-200" aria-label="Product image unavailable" />;
  }

  return (
    <div className={images.length > 1 ? "min-w-0 space-y-3 lg:grid lg:grid-cols-[64px_minmax(0,1fr)] lg:items-start lg:gap-3 lg:space-y-0 xl:grid-cols-[80px_minmax(0,1fr)]" : "min-w-0 space-y-3"}>
      <div
        className={`group relative aspect-[3/4] touch-pan-y overflow-hidden bg-gray-100 ${images.length > 1 ? "lg:col-start-2 lg:row-start-1" : ""}`}
        onTouchStart={(event) => beginSwipe(event.touches[0].clientX)}
        onTouchEnd={(event) => endSwipe(event.changedTouches[0].clientX)}
      >
        <Image key={current.id} src={current.url} alt={current.alt || productName} fill priority quality={90} className="pointer-events-none animate-fade-in-up object-contain transition-transform duration-500 group-hover:scale-[1.03]" sizes="(max-width: 768px) 100vw, 50vw" />
        <div className="absolute right-3 bottom-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm shadow-lg transition-opacity opacity-0 group-hover:opacity-100" aria-hidden="true">
          <Expand size={15} strokeWidth={2} />
        </div>
        <button type="button" onClick={() => setActionsVisible((visible) => !visible)} className="absolute inset-0 z-10 cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-black" aria-label={`Show actions for image ${safeIndex + 1} of ${images.length}`} aria-expanded={actionsVisible} />
        {discountPercent > 0 && <span className="badge-sale absolute left-3 top-3 px-3 py-1 text-sm">-{discountPercent}% OFF</span>}
        <div className={`absolute bottom-3 right-3 z-20 flex gap-2 transition-opacity ${actionsVisible ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"}`}>
          <button type="button" onClick={() => void saveCurrentPhoto()} disabled={saveStatus === "saving"} className="btn-sweep btn-sweep-right btn-sweep-ink flex h-11 items-center justify-center gap-2 rounded-full bg-white px-4 text-xs font-bold text-brand-black shadow-md disabled:opacity-60" aria-label={`Save photo ${safeIndex + 1} of ${images.length}`}><Download size={16} aria-hidden="true" /> <span>Save photo</span></button>
          <button type="button" onClick={() => setLightboxOpen(true)} className="flex h-11 w-11 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-black" aria-label={`Open image ${safeIndex + 1} of ${images.length} in lightbox`}><Expand size={17} aria-hidden="true" /></button>
        </div>
        {images.length > 1 && (
          <>
            <button type="button" onClick={() => move(-1)} className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-black shadow-sm transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100" aria-label="Previous product image"><ChevronLeft size={20} /></button>
            <button type="button" onClick={() => move(1)} className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-black shadow-sm transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100" aria-label="Next product image"><ChevronRight size={20} /></button>
            <span className="absolute bottom-3 left-3 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-white">{safeIndex + 1} / {images.length}</span>
          </>
        )}
      </div>
      <span className="sr-only" role="status" aria-live="polite">{saveStatus === "saving" ? "Preparing product photo." : saveStatus === "downloaded" ? "Product photo download started." : saveStatus === "error" ? "Product photo could not be saved." : ""}</span>

      {images.length > 1 && (
        <div ref={thumbnails} className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide lg:col-start-1 lg:row-start-1 lg:max-h-[38rem] lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto lg:pb-0" aria-label="Product images">
          {images.map((image, index) => (
            <button key={image.id} type="button" onClick={() => setSelected(index)} aria-current={safeIndex === index} aria-label={`Show image ${index + 1} of ${images.length}`} className="relative h-20 w-16 flex-shrink-0 overflow-hidden border-2 border-transparent transition-colors hover:border-gray-400 focus-visible:outline-2 focus-visible:outline-brand-pink aria-current:border-brand-black xl:h-24 xl:w-20">
              <Image src={image.url} alt="" fill quality={80} className="object-contain" sizes="80px" loading={index < 3 ? "eager" : "lazy"} />
            </button>
          ))}
        </div>
      )}

      <Dialog.Root open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="store-dialog-overlay fixed inset-0 z-[230] bg-black/90" />
          <Dialog.Content className="store-dialog-content fixed inset-0 z-[231] flex items-center justify-center p-2 focus:outline-none bg-black">
            <Dialog.Title className="sr-only">{productName} image gallery</Dialog.Title>
            <Dialog.Description className="sr-only">Image {safeIndex + 1} of {images.length}. Use the left and right arrow keys to navigate.</Dialog.Description>
            <Dialog.Close className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 backdrop-blur-sm" aria-label="Close image gallery"><X size={22} /></Dialog.Close>
            <button type="button" onClick={() => void saveCurrentPhoto()} disabled={saveStatus === "saving"} className="absolute left-4 top-4 z-10 flex h-11 items-center justify-center gap-2 rounded-full bg-white px-4 text-xs font-bold text-black hover:bg-neutral-200 disabled:opacity-60 backdrop-blur-sm"><Download size={16} aria-hidden="true" /> Save photo</button>
            <div className="relative h-[92vh] w-full max-w-[960px] flex items-center justify-center"><Image key={`lightbox-${current.id}`} src={current.url} alt={current.alt || productName} fill quality={90} className="animate-fade-in-up object-contain max-h-[85vh]" sizes="100vw" /></div>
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
