"use client";

import { useState } from "react";
import { ArrowRight, Phone } from "lucide-react";

function normalizeGhana(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("233") && digits.length === 12) return "+" + digits;
  if (digits.startsWith("0") && digits.length === 10) return "+233" + digits.slice(1);
  return null;
}

export default function Newsletter() {
  const [phone, setPhone] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const normalized = normalizeGhana(phone);
    if (!normalized) {
      setError("Enter a valid Ghana number e.g. 0244 000 000");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/phone-signups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, source: "newsletter" }),
      });
      if (res.ok) setSubmitted(true);
      else setError("Something went wrong. Try again.");
    } catch { setError("Network error."); }
    finally { setLoading(false); }
  }

  return (
    <section className="bg-brand-black py-8">
      <div className="container-store">
        <div className="max-w-lg mx-auto text-center">
          <p className="text-brand-gold text-[10px] font-bold uppercase tracking-[0.35em] mb-1.5">
            Drop alerts on WhatsApp
          </p>
          <h2 className="text-xl sm:text-2xl font-black uppercase text-white mb-1.5 leading-tight">
            Be First to <span className="text-brand-gold">Know Every Drop</span>
          </h2>
          <p className="text-gray-500 text-xs mb-4 leading-relaxed">
            We&apos;ll send new drops, flash sales, and order updates straight to your WhatsApp.
          </p>

          {submitted ? (
            <div className="inline-flex items-center gap-2 bg-green-500/10 border border-green-500/30 px-4 py-2.5 text-green-400 text-xs font-semibold">
              <Phone size={13} />
              You&apos;re in! Watch WhatsApp for your first drop alert.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex max-w-sm mx-auto">
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600 pointer-events-none">
                  <Phone size={14} />
                </span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => { setPhone(e.target.value); setError(""); }}
                  placeholder="0244 000 000"
                  required
                  aria-label="Ghana phone number"
                  className="w-full bg-[#1c1c1c] border border-white/15 pl-9 pr-3 py-3 text-sm text-white placeholder-white/25 focus:outline-none focus:border-brand-gold/60 transition-colors"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex items-center justify-center gap-1.5 bg-brand-gold text-black text-xs font-black uppercase tracking-widest px-5 py-3 hover:bg-brand-gold/90 transition-colors disabled:opacity-60 cursor-pointer"
              >
                {loading ? "..." : <><ArrowRight size={13} /> Join</>}
              </button>
            </form>
          )}

          {error && <p className="text-red-400 text-xs mt-2">{error}</p>}
          <p className="text-gray-700 text-[10px] mt-3">
            Ghana numbers only · We never spam · Opt out anytime
          </p>
        </div>
      </div>
    </section>
  );
}
