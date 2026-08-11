"use client";

import { useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Copy, Facebook, MessageCircle, Share2, X } from "lucide-react";
import { canonicalProductUrl, productShareLinks } from "@/lib/productShare";

export default function ProductShare({ slug, title }: { slug: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const url = useMemo(() => {
    const origin = process.env.NEXT_PUBLIC_SITE_URL?.trim()
      || (typeof window === "undefined" ? "http://localhost:3007" : window.location.origin);
    return canonicalProductUrl(origin, slug);
  }, [slug]);
  const links = productShareLinks(url, title);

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
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopyFailed(true);
    }
  }

  async function nativeShare() {
    if (!navigator.share) {
      await copyLink();
      return;
    }
    try {
      await navigator.share({ title, text: `${title} — LAMPSI`, url });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) await copyLink();
    }
  }

  const options = [
    { label: "WhatsApp", href: links.whatsapp, icon: MessageCircle },
    { label: "Facebook", href: links.facebook, icon: Facebook },
    { label: "X", href: links.x, icon: Share2 },
    { label: "Snapchat", href: links.snapchat, icon: Share2 },
  ];

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={nativeShare} className="flex min-h-11 items-center gap-2 rounded-sm border border-gray-300 px-3 text-xs font-semibold hover:border-brand-black"><Share2 size={15} aria-hidden="true" /> {copied ? "Link copied" : "Share"}</button>
        <Dialog.Trigger asChild><button type="button" className="flex min-h-11 items-center gap-2 rounded-sm border border-gray-300 px-3 text-xs font-semibold hover:border-brand-black"><Share2 size={15} aria-hidden="true" /> Share Options</button></Dialog.Trigger>
        <span className="sr-only" role="status" aria-live="polite">{copied ? "Canonical product link copied." : copyFailed ? "Could not copy the product link." : ""}</span>
      </div>
      <Dialog.Portal>
        <Dialog.Overlay className="store-dialog-overlay fixed inset-0 z-[210] bg-black/55" />
        <Dialog.Content className="store-dialog-content fixed inset-x-0 bottom-0 z-[211] rounded-t-2xl bg-white p-5 shadow-2xl focus:outline-none sm:bottom-auto sm:left-1/2 sm:right-auto sm:top-1/2 sm:w-[min(440px,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg">
          <Dialog.Title className="text-lg font-black uppercase tracking-tight">Share this style</Dialog.Title>
          <Dialog.Description className="mt-1 pr-10 text-sm text-gray-500">Send {title} to a friend.</Dialog.Description>
          <Dialog.Close className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full text-gray-600 hover:bg-gray-100" aria-label="Close share options"><X size={20} aria-hidden="true" /></Dialog.Close>
          <div className="mt-5 grid grid-cols-2 gap-2">
            {options.map(({ label, href, icon: Icon }) => <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center gap-2 rounded-sm border border-gray-200 px-3 text-sm font-semibold transition-colors hover:border-brand-black"><Icon size={16} aria-hidden="true" />{label}</a>)}
          </div>
          <button type="button" onClick={copyLink} className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-sm bg-brand-black px-4 text-sm font-bold text-white hover:bg-brand-pink">{copied ? <><Check size={17} aria-hidden="true" /> Link copied</> : copyFailed ? <><Copy size={17} aria-hidden="true" /> Copy failed — try again</> : <><Copy size={17} aria-hidden="true" /> Copy Link</>}</button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
