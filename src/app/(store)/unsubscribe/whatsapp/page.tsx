"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle, MessageCircleOff } from "lucide-react";
import { usePublicSettings } from "@/hooks/usePublicSettings";

export default function WhatsAppUnsubscribePage() {
  const settings = usePublicSettings();
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/phone-signups/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Unable to update your preference.");
      setDone(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update your preference.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="container-store flex min-h-[65vh] items-center justify-center py-16">
      <section className="w-full max-w-md border border-gray-200 bg-white p-7 shadow-sm">
        {done ? (
          <div className="text-center">
            <CheckCircle className="mx-auto text-green-600" size={36} />
            <h1 className="mt-4 text-2xl font-black">You are unsubscribed</h1>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              Promotional WhatsApp alerts from {settings.site_name} have been disabled for that number.
              Transactional messages about an order may still be sent when necessary.
            </p>
            <Link href="/" className="btn-primary mt-6 inline-flex">Return to store</Link>
          </div>
        ) : (
          <>
            <MessageCircleOff className="text-brand-pink" size={32} />
            <h1 className="mt-4 text-2xl font-black">Stop WhatsApp alerts</h1>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              Enter the Ghana phone number used to join the {settings.site_name} alert list.
            </p>
            <form onSubmit={submit} className="mt-6 space-y-4">
              <label className="block text-xs font-bold uppercase tracking-widest">
                Phone number
                <input
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="0244 000 000"
                  autoComplete="tel"
                  required
                  className="input-field mt-2"
                />
              </label>
              {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
              <button type="submit" disabled={loading} className="btn-primary w-full py-3 disabled:opacity-50">
                {loading ? "Updating…" : "Unsubscribe"}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
