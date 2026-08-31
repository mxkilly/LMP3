"use client";

import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import type { RefObject } from "react";
import { ExternalLink, Headphones, Mail, MessageCircle, Phone, X } from "lucide-react";
import AiHandoffForm from "@/components/ai/AiHandoffForm";

export type AiHumanSupportOptions = {
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  hours: string | null;
  contactPageUrl: string;
};

type AiHumanSupportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversationId: string | null;
  onConversationReady: (conversationId: string) => void;
  canRequestHandoff: boolean;
  support: AiHumanSupportOptions;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
  fallbackFocusRef: RefObject<HTMLButtonElement | null>;
};

export default function AiHumanSupportDialog({
  open,
  onOpenChange,
  conversationId,
  onConversationReady,
  canRequestHandoff,
  support,
  returnFocusRef,
  fallbackFocusRef,
}: AiHumanSupportDialogProps) {
  const hasDirectContact = Boolean(support.email || support.phone || support.whatsapp);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-[2px] motion-safe:animate-in motion-safe:fade-in" />
        <Dialog.Content
          className="fixed inset-x-0 bottom-0 z-[71] max-h-[min(92dvh,48rem)] overflow-y-auto overscroll-contain rounded-t-2xl bg-white shadow-2xl focus:outline-none sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-[min(30rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border sm:border-black/10"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const requestedTarget = returnFocusRef.current;
            const focusTarget = requestedTarget?.isConnected ? requestedTarget : fallbackFocusRef.current;
            if (focusTarget?.isConnected) focusTarget.focus();
          }}
        >
          <div className="flex items-start gap-3 border-b border-black/10 px-5 pb-4 pt-5 sm:px-6 sm:pt-6">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-pink-50 text-brand-pink">
              <Headphones size={20} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-base font-extrabold text-neutral-950">Human Support</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-6 text-neutral-600">
                Need help from the LAMPSI team? You can request human assistance and we&apos;ll pass along the relevant conversation details.
              </Dialog.Description>
            </div>
            <Dialog.Close className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950" aria-label="Close Human Support">
              <X size={19} aria-hidden="true" />
            </Dialog.Close>
          </div>

          <div className="space-y-5 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pb-6">
            {canRequestHandoff ? (
              <AiHandoffForm
                conversationId={conversationId}
                onConversationReady={onConversationReady}
                onClose={() => onOpenChange(false)}
              />
            ) : (
              <p className="rounded-xl border border-black/10 bg-neutral-50 p-4 text-sm leading-6 text-neutral-700">
                Conversation handoff is not currently enabled. Use one of the available contact options below.
              </p>
            )}

            <section aria-labelledby="ai-support-contact-heading">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 id="ai-support-contact-heading" className="text-sm font-extrabold text-neutral-950">Other ways to contact LAMPSI</h3>
                  {support.hours ? <p className="mt-1 text-xs leading-5 text-neutral-500">Support hours: {support.hours}</p> : null}
                </div>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {support.email ? (
                  <a href={`mailto:${support.email}`} className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-lg border border-neutral-200 px-3 text-sm font-bold text-neutral-800 hover:border-brand-pink hover:text-brand-pink">
                    <Mail size={16} className="shrink-0" aria-hidden="true" />
                    <span className="truncate">Email support</span>
                  </a>
                ) : null}
                {support.phone ? (
                  <a href={`tel:+${support.phone}`} className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-lg border border-neutral-200 px-3 text-sm font-bold text-neutral-800 hover:border-brand-pink hover:text-brand-pink">
                    <Phone size={16} className="shrink-0" aria-hidden="true" />
                    <span className="truncate">Call +{support.phone}</span>
                  </a>
                ) : null}
                {support.whatsapp ? (
                  <a
                    href={`https://wa.me/${support.whatsapp}?text=${encodeURIComponent("Hi LAMPSI, I need help.")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-lg border border-neutral-200 px-3 text-sm font-bold text-neutral-800 hover:border-brand-pink hover:text-brand-pink"
                  >
                    <MessageCircle size={16} className="shrink-0" aria-hidden="true" />
                    <span className="truncate">WhatsApp support</span>
                    <ExternalLink size={13} className="ml-auto shrink-0" aria-hidden="true" />
                  </a>
                ) : null}
                <Link href={support.contactPageUrl} onClick={() => onOpenChange(false)} className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-lg border border-neutral-200 px-3 text-sm font-bold text-neutral-800 hover:border-brand-pink hover:text-brand-pink">
                  <ExternalLink size={16} className="shrink-0" aria-hidden="true" />
                  <span className="truncate">Contact page</span>
                </Link>
              </div>
              {!hasDirectContact ? <p className="mt-2 text-xs leading-5 text-neutral-500">Current contact details are available on the LAMPSI contact page.</p> : null}
            </section>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
