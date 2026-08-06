"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Phone } from "lucide-react";
import { usePublicSettings } from "@/hooks/usePublicSettings";
import { settingBoolean } from "@/lib/publicSettings";

function normalizeGhana(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("233") && digits.length === 12) return `+${digits}`;
  if (digits.startsWith("0") && digits.length === 10) return `+233${digits.slice(1)}`;
  return null;
}

export default function Newsletter() {
  const settings = usePublicSettings();
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!settingBoolean(settings.marketing_whatsapp_enabled, false)) return null;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!normalizeGhana(phone)) {
      setError("Enter a valid Ghana number, for example 0244 000 000.");
      return;
    }
    if (!consent) {
      setError("Confirm that you agree to receive WhatsApp marketing alerts.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/phone-signups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, source: "homepage", consent: true }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Unable to join the alert list.");
      setSubmitted(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to join the alert list.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="bg-brand-black py-10">
      <div className="container-store">
        <div className="mx-auto max-w-xl text-center">
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.35em] text-brand-gold">WhatsApp drop alerts</p>
          <h2 className="mb-2 text-xl font-black uppercase leading-tight text-white sm:text-2xl">
            Be First to <span className="text-brand-gold">Know Every Drop</span>
          </h2>
          <p className="mb-5 text-xs leading-relaxed text-gray-400">{settings.marketing_whatsapp_copy}</p>

          {submitted ? (
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 border border-green-500/30 bg-green-500/10 px-4 py-2.5 text-xs font-semibold text-green-400">
                <Phone size={13} /> You are subscribed to WhatsApp drop alerts.
              </div>
              <p className="text-[11px] text-gray-500">
                You can <Link href="/unsubscribe/whatsapp" className="underline">opt out here</Link> at any time.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mx-auto max-w-md space-y-3 text-left">
              <div className="flex">
                <div className="relative flex-1">
                  <Phone size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-600" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(event) => { setPhone(event.target.value); setError(""); }}
                    placeholder="0244 000 000"
                    required
                    aria-label="Ghana phone number"
                    className="w-full border border-white/15 bg-[#1c1c1c] py-3 pl-9 pr-3 text-sm text-white placeholder-white/25 outline-none transition-colors focus:border-brand-gold/60"
                  />
                </div>
                <button type="submit" disabled={loading} className="flex items-center justify-center gap-1.5 bg-brand-gold px-5 py-3 text-xs font-black uppercase tracking-widest text-black transition-colors hover:bg-brand-gold/90 disabled:opacity-60">
                  {loading ? "…" : <><ArrowRight size={13} /> Join</>}
                </button>
              </div>
              <label className="flex cursor-pointer items-start gap-2 text-[11px] leading-relaxed text-gray-500">
                <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-0.5" />
                <span>I agree to receive promotional WhatsApp messages from {settings.site_name}. Message frequency varies. I can opt out at any time.</span>
              </label>
            </form>
          )}

          {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
        </div>
      </div>
    </section>
  );
}
