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
    { label: "WhatsApp", href: links.whatsapp, icon: MessageCircle, iconClass: "bg-emerald-50 text-emerald-700" },
    { label: "Email", href: links.email, icon: Mail, iconClass: "bg-amber-50 text-amber-700" },
    { label: "Facebook", href: links.facebook, icon: Facebook, iconClass: "bg-blue-50 text-blue-700" },
    { label: "X", href: links.x, icon: Share2, iconClass: "bg-neutral-100 text-neutral-900" },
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
          <div className="mt-5 grid grid-cols-3 gap-2">
            <button type="button" onClick={copyLink} className="flex min-h-20 flex-col items-center justify-center gap-2 rounded-lg border border-gray-200 px-2 text-center text-xs font-bold transition-[border-color,background-color] hover:border-brand-black hover:bg-gray-50">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100 text-neutral-900">{copied ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}</span>
              {copied ? "Link copied" : "Copy Link"}
            </button>
            <button type="button" onClick={() => { recordProductInteraction(productId, "SHARE"); setQrOpen(true); }} className="flex min-h-20 flex-col items-center justify-center gap-2 rounded-lg border border-gray-200 px-2 text-center text-xs font-bold transition-[border-color,background-color] hover:border-brand-black hover:bg-gray-50">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100 text-neutral-900"><QrCode size={17} aria-hidden="true" /></span>
              QR Code
            </button>
            {options.map(({ label, href, icon: Icon, iconClass }) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" onClick={() => recordProductInteraction(productId, "SHARE")} className="flex min-h-20 flex-col items-center justify-center gap-2 rounded-lg border border-gray-200 px-2 text-center text-xs font-bold transition-[border-color,background-color] hover:border-brand-black hover:bg-gray-50">
                <span className={`flex h-9 w-9 items-center justify-center rounded-full ${iconClass}`}><Icon size={17} aria-hidden="true" /></span>
                {label}
              </a>
            ))}
          </div>
          <div className="mt-4 rounded-lg bg-neutral-100 px-3 py-2.5">
            <p className="truncate text-xs text-gray-500">{url}</p>
            {copyFailed && <p role="alert" className="mt-1 text-xs font-semibold text-red-700">Copy failed — try again.</p>}
          </div>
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
