"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { CheckCircle2, Headphones } from "lucide-react";

export default function AiHandoffForm({
  conversationId,
  onClose,
  onConversationReady,
}: {
  conversationId: string | null;
  onClose: () => void;
  onConversationReady: (conversationId: string) => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState("");
  const reasonRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    reasonRef.current?.focus();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries([...form.entries()].map(([key, value]) => [key, String(value).trim() || undefined]));
    try {
      const response = await fetch("/api/ai/handoff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(conversationId ? { conversationId } : {}),
          sourcePage: window.location.pathname,
          ...body,
        }),
      });
      const payload = await response.json().catch(() => null) as { error?: string; conversationId?: string } | null;
      if (!response.ok) {
        throw new Error(payload?.error || "Support could not be requested.");
      }
      if (payload?.conversationId) onConversationReady(payload.conversationId);
      setComplete(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Support could not be requested.");
    } finally {
      setSubmitting(false);
    }
  }

  if (complete) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950" role="status">
        <CheckCircle2 size={22} aria-hidden="true" />
        <p className="mt-2 text-sm font-extrabold">Your handoff is saved.</p>
        <p className="mt-1 text-xs leading-relaxed">A LAMPSI team member can review the conversation, so you should not need to repeat everything.</p>
        <button type="button" onClick={onClose} className="mt-3 min-h-11 text-xs font-bold underline underline-offset-4">Back to conversation</button>
      </div>
    );
  }

  return (
    <form id="ai-human-handoff-form" onSubmit={submit} className="space-y-3 rounded-xl border border-black/10 bg-amber-50 p-4" aria-label="Request human support">
      <div>
        <p className="flex items-center gap-2 text-sm font-extrabold text-neutral-950"><Headphones size={17} aria-hidden="true" /> Request human support</p>
        <p className="mt-1 text-xs leading-relaxed text-neutral-600">We’ll pass along the available conversation details. Add only the contact information you want staff to use.</p>
      </div>
      <label className="block text-xs font-bold text-neutral-800">
        What needs staff attention? <span aria-hidden="true">*</span>
        <textarea ref={reasonRef} name="reason" required minLength={5} maxLength={500} rows={3} className="mt-1 w-full resize-y rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-normal" />
      </label>
      <label className="block text-xs font-bold text-neutral-800">Topic
        <input name="topic" maxLength={80} placeholder="e.g. Delivery issue" className="mt-1 min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm font-normal" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-bold text-neutral-800">Name <span className="font-normal text-neutral-500">(optional)</span>
          <input name="contactName" maxLength={100} autoComplete="name" className="mt-1 min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm font-normal" />
        </label>
        <label className="block text-xs font-bold text-neutral-800">Phone <span className="font-normal text-neutral-500">(optional)</span>
          <input name="contactPhone" maxLength={30} autoComplete="tel" inputMode="tel" className="mt-1 min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm font-normal" />
        </label>
      </div>
      <label className="block text-xs font-bold text-neutral-800">Email <span className="font-normal text-neutral-500">(optional)</span>
        <input name="contactEmail" type="email" maxLength={254} autoComplete="email" className="mt-1 min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm font-normal" />
      </label>
      {error && <p className="text-xs font-semibold text-red-700" role="alert">{error}</p>}
      <button type="submit" disabled={submitting} className="min-h-11 w-full rounded-lg bg-neutral-950 px-4 text-xs font-extrabold uppercase tracking-[0.14em] text-white hover:bg-brand-pink disabled:opacity-50">{submitting ? "Saving request..." : "Request human support"}</button>
    </form>
  );
}
