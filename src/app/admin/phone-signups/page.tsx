"use client";

import { useEffect, useState } from "react";
import { Download, Send } from "lucide-react";
import AdminNav from "@/components/admin/AdminNav";

interface Signup {
  id: string;
  phone: string;
  source: string;
  whatsappOptIn: boolean;
  consentAt: string | null;
  unsubscribedAt: string | null;
  lastSentAt: string | null;
  createdAt: string;
}

function csvCell(value: unknown): string {
  const text = String(value ?? "");
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function PhoneSignupsPage() {
  const [signups, setSignups] = useState<Signup[]>([]);
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [headline, setHeadline] = useState("");
  const [url, setUrl] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [campaignCursor, setCampaignCursor] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(0);

  function load() {
    setLoading(true);
    fetch("/api/admin/phone-signups")
      .then((response) => response.json())
      .then((payload) => {
        setSignups(payload.signups ?? []);
        setConfigured(Boolean(payload.configured));
      })
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  function handleDownload() {
    const rows = [
      ["Phone", "Source", "Opted in", "Consent date", "Unsubscribed", "Last sent", "Created"],
      ...signups.map((signup) => [
        signup.phone,
        signup.source,
        signup.whatsappOptIn ? "Yes" : "No",
        signup.consentAt || "",
        signup.unsubscribedAt || "",
        signup.lastSentAt || "",
        signup.createdAt,
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const downloadUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = downloadUrl;
    anchor.download = `lampsi-whatsapp-consents-${Date.now()}.csv`;
    anchor.click();
    URL.revokeObjectURL(downloadUrl);
  }

  async function sendCampaign(event: React.FormEvent) {
    event.preventDefault();
    setSending(true);
    setMessage("");
    const response = await fetch("/api/admin/phone-signups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ headline, url, cursor: campaignCursor || undefined }),
    });
    const payload = await response.json();
    if (response.ok) {
      setCampaignCursor(payload.nextCursor || null);
      setRemaining(payload.remaining || 0);
      setMessage(`Sent ${payload.sent}/${payload.attempted}. ${payload.remaining ? `${payload.remaining} remain for the next batch.` : "Campaign complete."}`);
      load();
    } else {
      setMessage(payload.error || "Campaign failed.");
    }
    setSending(false);
  }

  const activeCount = signups.filter((signup) => signup.whatsappOptIn && !signup.unsubscribedAt).length;

  return (
    <div className="flex min-h-screen">
      <AdminNav />
      <main className="flex-1 overflow-auto p-8">
        <div className="max-w-4xl">
          <div className="mb-1 flex items-center justify-between">
            <h1 className="text-2xl font-black">WhatsApp Subscribers</h1>
            {signups.length > 0 && (
              <button type="button" onClick={handleDownload} className="btn-outline flex items-center gap-2 text-sm">
                <Download size={14} /> Export consent log
              </button>
            )}
          </div>
          <p className="mb-8 text-sm text-gray-500">Only customers with explicit, current consent are included in campaigns.</p>

          <section className="mb-8 border border-gray-200 bg-white p-5">
            <h2 className="mb-1 text-sm font-bold uppercase tracking-widest">Send approved WhatsApp template</h2>
            <p className="mb-4 text-xs text-gray-500">
              Sends up to 50 opted-in subscribers per batch using WHATSAPP_DROP_TEMPLATE_NAME. The template must be approved in Meta WhatsApp Manager.
            </p>
            {!configured && <p className="mb-4 border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">WhatsApp Cloud API is not configured in Vercel.</p>}
            <form onSubmit={sendCampaign} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <input className="input-field" value={headline} onChange={(event) => { setHeadline(event.target.value); setCampaignCursor(null); setRemaining(0); }} placeholder="New drop: Summer collection" required maxLength={150} />
              <input className="input-field" type="url" value={url} onChange={(event) => { setUrl(event.target.value); setCampaignCursor(null); setRemaining(0); }} placeholder="https://yourdomain.com/shop" required />
              <button className="btn-primary flex items-center justify-center gap-2" disabled={!configured || sending || activeCount === 0}>
                <Send size={14} /> {sending ? "Sending…" : campaignCursor ? `Send next ${Math.min(remaining, 50)}` : `Send first ${Math.min(activeCount, 50)}`}
              </button>
            </form>
            {message && <p className="mt-3 text-xs font-medium">{message}</p>}
          </section>

          {loading ? (
            <p className="text-sm text-gray-400">Loading…</p>
          ) : signups.length === 0 ? (
            <div className="py-16 text-center text-gray-400"><p className="text-sm">No WhatsApp signups yet.</p></div>
          ) : (
            <div className="border border-gray-200 bg-white">
              {signups.map((signup) => (
                <div key={signup.id} className="flex items-center justify-between border-b border-gray-100 px-4 py-3 last:border-0">
                  <div>
                    <p className="font-mono text-sm font-medium">{signup.phone}</p>
                    <p className="text-xs text-gray-400">via {signup.source}</p>
                  </div>
                  <div className="text-right text-xs">
                    <p className={signup.whatsappOptIn && !signup.unsubscribedAt ? "font-semibold text-green-600" : "font-semibold text-gray-400"}>
                      {signup.whatsappOptIn && !signup.unsubscribedAt ? "Opted in" : "Opted out"}
                    </p>
                    <p className="text-gray-400">{new Date(signup.createdAt).toLocaleDateString("en-GH")}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
