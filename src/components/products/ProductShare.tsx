"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import Image from "next/image";
import QRCode from "qrcode";
import { Check, Copy, Facebook, Mail, MessageCircle, QrCode, Share2, X } from "lucide-react";
import { attemptNativeProductShare, canonicalProductUrl, productShareLinks } from "@/lib/productShare";
import { recordProductInteraction } from "@/lib/productDiscovery.client";

export default function ProductShare({ productId, slug, title }: { productId: string; slug: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [qrError, setQrError] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const url = useMemo(() => {
    const origin = process.env.NEXT_PUBLIC_SITE_URL?.trim()
      || (typeof window === "undefined" ? "http://localhost:3007" : window.location.origin);
    return canonicalProductUrl(origin, slug);
  }, [slug]);
  const links = productShareLinks(url, title);

  useEffect(() => {
    if (!qrOpen) return;
    setQrError(false);
    void QRCode.toDataURL(url, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 320,
      color: { dark: "#111111", light: "#ffffff" },
    }).then(setQrDataUrl).catch(() => setQrError(true));
  }, [qrOpen, url]);

  async function shareProduct() {
    const result = await attemptNativeProductShare(navigator, url, title);
    if (result === "shared") recordProductInteraction(productId, "SHARE");
    if (result === "unsupported" || result === "failed") setOpen(true);
  }

  async function copyLink() {
    setCopyFailed(false);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const input = document.createElement("textarea");
        input.value = url;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        const copiedWithFallback = document.execCommand("copy");
        input.remove();
        if (!copiedWithFallback) throw new Error("Copy is unavailable");
      }
      setCopied(true);
      recordProductInteraction(productId, "SHARE");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopyFailed(true);
    }
  }

  const options = [
    { label: "WhatsApp", href: links.whatsapp, icon: MessageCircle },
    { label: "Email", href: links.email, icon: Mail },
    { label: "Facebook", href: links.facebook, icon: Facebook },
    { label: "X", href: links.x, icon: Share2 },
  ];

  return (
    <Dialog.Root modal open={open} onOpenChange={setOpen}>
      <button ref={triggerRef} type="button" onClick={() => void shareProduct()} className="inline-flex h-11 min-w-24 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-gray-300 px-4 text-xs font-bold transition-colors hover:border-brand-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black">
        <Share2 size={16} aria-hidden="true" /> Share
      </button>
      <span className="sr-only" role="status" aria-live="polite">{copied ? "Canonical product link copied." : copyFailed ? "Could not copy the product link." : ""}</span>
      <Dialog.Portal>
        <Dialog.Overlay className="share-dialog-overlay fixed inset-0 z-[210] bg-black/55" />
        <Dialog.Content onCloseAutoFocus={(event) => { event.preventDefault(); triggerRef.current?.focus(); }} className="share-dialog-content fixed inset-x-0 bottom-0 z-[211] max-h-[calc(100dvh-1rem)] overflow-y-auto rounded-t-2xl bg-white px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 shadow-2xl focus:outline-none sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[min(440px,calc(100vw-2rem))] sm:rounded-lg sm:p-6">
          <Dialog.Title className="text-lg font-black uppercase tracking-tight">Share this style</Dialog.Title>
          <Dialog.Description className="mt-1 pr-10 text-sm text-gray-500">Send {title} to a friend.</Dialog.Description>
          <Dialog.Close className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full text-gray-600 hover:bg-gray-100" aria-label="Close share dialog"><X size={20} aria-hidden="true" /></Dialog.Close>
          <div className="mt-5 grid grid-cols-2 gap-2">
            {options.map(({ label, href, icon: Icon }) => <a key={label} href={href} target="_blank" rel="noopener noreferrer" onClick={() => recordProductInteraction(productId, "SHARE")} className="flex min-h-12 items-center gap-2 rounded-sm border border-gray-200 px-3 text-sm font-semibold transition-colors hover:border-brand-black"><Icon size={16} aria-hidden="true" />{label}</a>)}
            <button type="button" onClick={() => { recordProductInteraction(productId, "SHARE"); setQrOpen(true); }} className="flex min-h-12 items-center gap-2 rounded-sm border border-gray-200 px-3 text-sm font-semibold transition-colors hover:border-brand-black"><QrCode size={16} aria-hidden="true" />QR Code</button>
          </div>
          <button type="button" onClick={copyLink} className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-sm bg-brand-black px-4 text-sm font-bold text-white hover:bg-brand-pink">{copied ? <><Check size={17} aria-hidden="true" /> Link copied</> : copyFailed ? <><Copy size={17} aria-hidden="true" /> Copy failed — try again</> : <><Copy size={17} aria-hidden="true" /> Copy Link</>}</button>
        </Dialog.Content>
      </Dialog.Portal>
      <Dialog.Root modal open={qrOpen} onOpenChange={setQrOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[220] bg-black/65" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[221] w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-lg bg-white p-5 text-center shadow-2xl focus:outline-none">
            <Dialog.Title className="text-lg font-black uppercase tracking-tight">Scan QR code</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-gray-500">Open the canonical page for {title} on another device.</Dialog.Description>
            <Dialog.Close className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full text-gray-600 hover:bg-gray-100" aria-label="Close QR code"><X size={20} aria-hidden="true" /></Dialog.Close>
            <div className="mx-auto mt-5 flex aspect-square w-full max-w-80 items-center justify-center bg-neutral-100 p-3">
              {qrDataUrl ? <Image src={qrDataUrl} alt={`QR code for ${title}`} width={320} height={320} unoptimized className="h-full w-full" /> : qrError ? <p role="alert" className="text-sm text-red-700">QR code could not be generated.</p> : <p role="status" className="text-sm text-gray-500">Generating QR code…</p>}
            </div>
            <button type="button" onClick={copyLink} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-brand-black px-4 text-sm font-bold text-white hover:bg-brand-pink"><Copy size={17} aria-hidden="true" />{copied ? "Link copied" : "Copy Link"}</button>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </Dialog.Root>
  );
}
