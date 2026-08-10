"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Upload, Check, Loader2, ExternalLink, AlertTriangle } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";

// ─── OG Image uploader — saves immediately, independent of main form ──────────
function OgImageSection() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [currentUrl, setCurrentUrl] = useState<string | null>(null);
  const [uploading, setUploading]   = useState(false);
  const [saved, setSaved]           = useState(false);
  const [error, setError]           = useState("");

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then(({ settings }) => { if (settings?.og_image_url) setCurrentUrl(settings.og_image_url); });
  }, []);

  async function handleFile(file: File) {
    setError("");
    setSaved(false);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const up = await fetch("/api/admin/upload", { method: "POST", body: form });
      const upData = await up.json();
      if (!up.ok) throw new Error(upData.error || "Upload failed");

      const save = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ og_image_url: upData.url }),
      });
      if (!save.ok) throw new Error("Failed to save setting");

      setCurrentUrl(upData.url);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setUploading(false);
    }
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3007";
  const absoluteUrl = currentUrl
    ? (currentUrl.startsWith("http") ? currentUrl : `${siteUrl}${currentUrl}`)
    : null;

  return (
    <section className="border border-gray-200 p-5 space-y-4">
      <div>
        <h2 className="text-sm font-bold uppercase tracking-widest mb-1">Social Sharing Image (OG Image)</h2>
        <p className="text-xs text-gray-500">
          This image appears when your site is shared on WhatsApp, Telegram, Facebook, Twitter, etc.
          Recommended: 1200×630 px, JPG or PNG.
        </p>
      </div>

      <div className="bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-800 space-y-1">
        <p className="font-bold">Important — Social preview only works on a public URL</p>
        <p>
          WhatsApp and Telegram bots cannot reach <code className="font-mono bg-amber-100 px-1">localhost</code>.
          Previews will work once the site is deployed to a real domain.
          For local testing, use a tunnel:{" "}
          <code className="font-mono bg-amber-100 px-1">ngrok http 3007</code> then update{" "}
          <code className="font-mono bg-amber-100 px-1">NEXT_PUBLIC_SITE_URL</code> to the ngrok URL.
        </p>
      </div>

      <div className="flex gap-4 items-start">
        <div className="flex-shrink-0 w-48 h-28 bg-gray-100 border border-gray-200 overflow-hidden relative">
          {currentUrl ? (
            <Image src={currentUrl} alt="OG preview" fill className="object-cover" sizes="192px" unoptimized />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-gray-300 text-xs text-center px-2">
              No OG image set
            </div>
          )}
          {uploading && (
            <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
              <Loader2 size={20} className="animate-spin text-brand-black" />
            </div>
          )}
        </div>

        <div className="flex-1 space-y-3">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-2 btn-primary text-sm px-4 py-2.5 disabled:opacity-60"
          >
            {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
            {uploading ? "Uploading…" : currentUrl ? "Replace OG image" : "Upload OG image"}
          </button>

          {saved && (
            <p className="flex items-center gap-1.5 text-green-600 text-xs font-semibold">
              <Check size={13} /> Saved! OG image updated.
            </p>
          )}
          {error && <p className="text-red-500 text-xs">{error}</p>}

          {absoluteUrl && (
            <div className="space-y-1">
              <p className="text-xs text-gray-500 font-semibold">Current OG image URL:</p>
              <a
                href={absoluteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-xs text-blue-600 hover:underline break-all"
              >
                {absoluteUrl}
                <ExternalLink size={10} className="flex-shrink-0" />
              </a>
              <p className="text-xs text-gray-400">
                Use <a href="https://developers.facebook.com/tools/debug/" target="_blank" rel="noopener noreferrer" className="underline">Facebook Sharing Debugger</a>{" "}
                or <a href="https://telegra.ph/" target="_blank" rel="noopener noreferrer" className="underline">Telegram&apos;s link preview</a> to validate once deployed.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

interface Settings {
  // SEO & Identity
  site_name:               string;
  site_tagline:            string;
  meta_description:        string;
  favicon_url:             string;
  logo_url:                string;
  logo_dark_url:           string;
  twitter_handle:          string;
  google_analytics_id:     string;
  // Contact & legal
  contact_email:           string;
  contact_phone:           string;
  contact_whatsapp:        string;
  contact_address:         string;
  contact_hours:           string;
  returns_address:         string;
  returns_window_days:     string;
  refund_processing_time: string;
  legal_last_updated:      string;
  // Social
  social_instagram_url:    string;
  social_tiktok_url:       string;
  social_facebook_url:     string;
  social_snapchat_url:     string;
  social_pinterest_url:    string;
  // Marketing
  marketing_whatsapp_enabled: string;
  marketing_whatsapp_copy: string;
  // Support
  support_widget_enabled:   string;
  support_whatsapp_enabled: string;
  support_tawk_enabled:     string;
  support_welcome_message:  string;
  // Footer
  footer_show_payment_badges: string;
  footer_show_social:       string;
  // Delivery
  delivery_standard:        string;
  delivery_express:         string;
  delivery_pickup:          string;
  free_delivery_threshold:  string;
  delivery_standard_estimate: string;
  delivery_express_estimate: string;
  pickup_instructions:      string;
  pay_on_delivery_instructions: string;
  // Payment methods
  payment_pod_enabled:      string;
  payment_online_enabled:   string;
  // Homepage
  homepage_new_in_limit:    string;
  homepage_trending_limit:  string;
  homepage_hot_deals_limit: string;
  homepage_influencer_limit: string;
}

const DEFAULTS: Settings = {
  site_name:               "LAMPSI",
  site_tagline:            "Ghana's Hottest Fashion Drop",
  meta_description:        "Shop the latest trends in women's, men's, and kids' fashion. Delivery options across Ghana and pay-on-delivery checkout.",
  favicon_url:             "",
  logo_url:                "",
  logo_dark_url:           "",
  twitter_handle:          "",
  google_analytics_id:     "",
  contact_email:           "",
  contact_phone:           "",
  contact_whatsapp:        "",
  contact_address:         "",
  contact_hours:           "Monday – Saturday, 8am – 8pm GMT",
  returns_address:         "",
  returns_window_days:     "7",
  refund_processing_time: "Timing is confirmed after the returned item is received and inspected.",
  legal_last_updated:      "2026-08-05",
  social_instagram_url:    "",
  social_tiktok_url:       "",
  social_facebook_url:     "",
  social_snapchat_url:     "",
  social_pinterest_url:    "",
  marketing_whatsapp_enabled: "false",
  marketing_whatsapp_copy: "Join our WhatsApp alert list for new drops and flash-sale announcements. You can opt out at any time.",
  support_widget_enabled:   "true",
  support_whatsapp_enabled: "true",
  support_tawk_enabled:     "false",
  support_welcome_message:  "Hi! Need help? Send us a message and our team will respond during support hours.",
  footer_show_payment_badges: "false",
  footer_show_social:       "true",
  delivery_standard:        "25",
  delivery_express:         "50",
  delivery_pickup:          "0",
  free_delivery_threshold:  "300",
  delivery_standard_estimate: "Estimated 2–5 business days",
  delivery_express_estimate: "Same-day or next-business-day where available",
  pickup_instructions:      "Pickup is available after the store confirms the order is ready.",
  pay_on_delivery_instructions: "Pay when your order arrives. The store will confirm the accepted payment options before delivery.",
  payment_pod_enabled:      "true",
  payment_online_enabled:   "false",
  homepage_new_in_limit:    "5",
  homepage_trending_limit:  "5",
  homepage_hot_deals_limit: "5",
  homepage_influencer_limit: "5",
};

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);
  const [saved, setSaved]       = useState(false);
  const [saveError, setSaveError] = useState("");
  const [paymentSystem, setPaymentSystem] = useState({
    deploymentEnabled: false,
    configured: false,
    available: false,
    reason: "KILL_SWITCH_OFF",
  });

  const [maintenance, setMaintenance]       = useState(false);
  const [maintenanceLoading, setMaintLoading] = useState(false);

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then(({ settings: s, paymentSystem: system }) => {
        setSettings({ ...DEFAULTS, ...s });
        if (system) setPaymentSystem(system);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
    fetch("/api/admin/maintenance")
      .then((r) => r.json())
      .then(({ maintenance: m }) => setMaintenance(!!m))
      .catch(() => {});
  }, []);

  async function toggleMaintenance() {
    const next = !maintenance;
    if (next && !confirm("Put the store in maintenance mode? Visitors will see a maintenance page until you turn it off.")) return;
    setMaintLoading(true);
    try {
      await fetch("/api/admin/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ maintenance: next }),
      });
      setMaintenance(next);
    } finally {
      setMaintLoading(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setSaveError("");
    try {
      const response = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Unable to save settings.");
      setSaved(true);
      window.dispatchEvent(new Event("lampsi-settings-updated"));
      setTimeout(() => setSaved(false), 2500);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Unable to save settings.");
    } finally {
      setSaving(false);
    }
  }

  function toggle(key: keyof Settings) {
    setSettings((s) => ({ ...s, [key]: s[key] === "true" ? "false" : "true" }));
  }

  function togglePaymentMethod(key: "payment_pod_enabled" | "payment_online_enabled") {
    setSaveError("");
    setSettings((current) => {
      const next = { ...current, [key]: current[key] === "true" ? "false" : "true" };
      if (next.payment_pod_enabled !== "true" && next.payment_online_enabled !== "true") {
        setSaveError("At least one payment method must remain enabled.");
        return current;
      }
      return next;
    });
  }

  function setNum(key: keyof Settings, value: string) {
    if (value === "" || /^\d*\.?\d*$/.test(value)) {
      setSettings((s) => ({ ...s, [key]: value }));
    }
  }

  function setStr(key: keyof Settings, value: string) {
    setSettings((s) => ({ ...s, [key]: value }));
  }

  if (loading) {
    return (
      <AdminShell>
          <div className="text-gray-400 text-sm">Loading settings...</div>
      </AdminShell>
    );
  }

  return (
    <AdminShell>
        <div className="max-w-2xl">
          <h1 className="text-2xl font-black mb-1">Site Settings</h1>
          <p className="text-gray-500 text-sm mb-6">
            Control site identity, SEO, delivery fees, homepage sections, support widget, and display settings.
          </p>

          {/* ── Maintenance Mode — top-level, outside the form ────────── */}
          <div className={`border p-5 mb-8 ${maintenance ? "border-red-300 bg-red-50" : "border-gray-200 bg-white"}`}>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertTriangle size={18} className={`flex-shrink-0 mt-0.5 ${maintenance ? "text-red-500" : "text-gray-400"}`} />
                <div>
                  <p className="font-bold text-sm">Maintenance Mode</p>
                  <p className="text-xs text-gray-500 mt-0.5 max-w-sm">
                    When enabled, all store pages redirect to a maintenance notice. The admin panel remains accessible.
                    {maintenance && (
                      <span className="block mt-1 text-red-600 font-semibold">
                        Store is currently OFFLINE — visitors see the maintenance page.
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleMaintenance}
                disabled={maintenanceLoading}
                className={`flex-shrink-0 px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer ${
                  maintenance
                    ? "bg-green-600 text-white hover:bg-green-700"
                    : "bg-red-600 text-white hover:bg-red-700"
                }`}
              >
                {maintenanceLoading ? "…" : maintenance ? "Turn Store Back ON" : "Enable Maintenance Mode"}
              </button>
            </div>
          </div>

          {/* OG Image — outside main form, saves immediately on upload */}
          <OgImageSection />

          <form onSubmit={handleSave} className="space-y-10 mt-10">

            {/* ── SEO & Identity ──────────────────────────────────────────── */}
            <section>
              <h2 className="text-sm font-bold uppercase tracking-widest mb-1 border-b pb-2">
                SEO &amp; Site Identity
              </h2>
              <p className="text-xs text-gray-400 mb-4">
                These values power the browser tab, search engine snippets, and social share previews.
                Changes take effect on the next page load.
              </p>
              <div className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Site Name</label>
                    <input
                      type="text"
                      className="input-field"
                      value={settings.site_name}
                      onChange={(e) => setStr("site_name", e.target.value)}
                      placeholder="LAMPSI"
                    />
                    <p className="text-xs text-gray-400 mt-0.5">Appears in browser tabs and search results</p>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tagline</label>
                    <input
                      type="text"
                      className="input-field"
                      value={settings.site_tagline}
                      onChange={(e) => setStr("site_tagline", e.target.value)}
                      placeholder="Ghana's Hottest Fashion Drop"
                    />
                    <p className="text-xs text-gray-400 mt-0.5">Used in homepage hero and page titles</p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Meta Description</label>
                  <textarea
                    className="input-field h-20 resize-none"
                    value={settings.meta_description}
                    onChange={(e) => setStr("meta_description", e.target.value)}
                    placeholder="Shop the latest trends in women's, men's, and kids' fashion..."
                    maxLength={160}
                  />
                  <p className="text-xs text-gray-400 mt-0.5">
                    Shown in Google search results. Keep under 160 characters.{" "}
                    <span className={settings.meta_description.length > 155 ? "text-red-500 font-semibold" : ""}>
                      {settings.meta_description.length}/160
                    </span>
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Favicon URL</label>
                    <input
                      type="url"
                      className="input-field"
                      value={settings.favicon_url}
                      onChange={(e) => setStr("favicon_url", e.target.value)}
                      placeholder="https://... or /favicon.ico"
                    />
                    <p className="text-xs text-gray-400 mt-0.5">Browser tab icon (ICO, PNG, or SVG)</p>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Twitter / X Handle</label>
                    <input
                      type="text"
                      className="input-field"
                      value={settings.twitter_handle}
                      onChange={(e) => setStr("twitter_handle", e.target.value)}
                      placeholder="@lampsi_gh"
                    />
                    <p className="text-xs text-gray-400 mt-0.5">Used in Twitter card meta tags</p>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Logo URL (light bg)</label>
                    <input
                      type="url"
                      className="input-field"
                      value={settings.logo_url}
                      onChange={(e) => setStr("logo_url", e.target.value)}
                      placeholder="https://... or /logo.svg"
                    />
                    <p className="text-xs text-gray-400 mt-0.5">Shown on white/light backgrounds</p>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Logo URL (dark bg)</label>
                    <input
                      type="url"
                      className="input-field"
                      value={settings.logo_dark_url}
                      onChange={(e) => setStr("logo_dark_url", e.target.value)}
                      placeholder="https://... or /logo-white.svg"
                    />
                    <p className="text-xs text-gray-400 mt-0.5">Shown on dark backgrounds (header/footer)</p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Google Analytics Measurement ID</label>
                  <input
                    type="text"
                    className="input-field"
                    value={settings.google_analytics_id}
                    onChange={(e) => setStr("google_analytics_id", e.target.value)}
                    placeholder="G-XXXXXXXXXX"
                  />
                  <p className="text-xs text-gray-400 mt-0.5">
                    Paste your GA4 Measurement ID. Leave blank to disable analytics.
                    Also set <code className="bg-gray-100 px-1">NEXT_PUBLIC_GA_ID</code> in .env for build-time use.
                  </p>
                </div>
              </div>
            </section>

            {/* ── Business Contact & Legal ─────────────────────────────── */}
            <section>
              <h2 className="text-sm font-bold uppercase tracking-widest mb-1 border-b pb-2">
                Business Contact &amp; Legal
              </h2>
              <p className="text-xs text-gray-400 mb-4">
                These values replace placeholder contact details across the storefront, support widget, legal pages, and transactional links.
              </p>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Customer Support Email</label>
                  <input type="email" className="input-field" value={settings.contact_email} onChange={(e) => setStr("contact_email", e.target.value)} placeholder="support@yourdomain.com" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Customer Support Phone</label>
                  <input type="tel" className="input-field" value={settings.contact_phone} onChange={(e) => setStr("contact_phone", e.target.value)} placeholder="+233 24 000 0000" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">WhatsApp Number</label>
                  <input type="tel" className="input-field" value={settings.contact_whatsapp} onChange={(e) => setStr("contact_whatsapp", e.target.value)} placeholder="233240000000 (country code, no +)" />
                  <p className="text-xs text-gray-400 mt-1">This database setting takes precedence over NEXT_PUBLIC_WHATSAPP_NUMBER.</p>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Support Hours</label>
                  <input type="text" className="input-field" value={settings.contact_hours} onChange={(e) => setStr("contact_hours", e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Business / Pickup Address</label>
                  <input type="text" className="input-field" value={settings.contact_address} onChange={(e) => setStr("contact_address", e.target.value)} placeholder="Your real business or pickup address" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Returns Address / Instructions</label>
                  <input type="text" className="input-field" value={settings.returns_address} onChange={(e) => setStr("returns_address", e.target.value)} placeholder="Address or instruction provided after return approval" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Return Request Window (days)</label>
                  <input type="number" min="1" max="90" step="1" className="input-field" value={settings.returns_window_days} onChange={(e) => setNum("returns_window_days", e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Legal Pages Last Reviewed</label>
                  <input type="date" className="input-field" value={settings.legal_last_updated} onChange={(e) => setStr("legal_last_updated", e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Refund Processing Statement</label>
                  <input type="text" className="input-field" value={settings.refund_processing_time} onChange={(e) => setStr("refund_processing_time", e.target.value)} maxLength={200} />
                </div>
              </div>
            </section>

            {/* ── Social & WhatsApp Marketing ───────────────────────────── */}
            <section>
              <h2 className="text-sm font-bold uppercase tracking-widest mb-1 border-b pb-2">Social &amp; WhatsApp Marketing</h2>
              <p className="text-xs text-gray-400 mb-4">Leave a social URL blank to hide that network. WhatsApp marketing can be enabled only after the required Meta Cloud API variables and approved templates are configured in Vercel.</p>
              <div className="space-y-4">
                {([
                  { key: "social_instagram_url", label: "Instagram URL" },
                  { key: "social_tiktok_url", label: "TikTok URL" },
                  { key: "social_facebook_url", label: "Facebook URL" },
                  { key: "social_snapchat_url", label: "Snapchat URL" },
                  { key: "social_pinterest_url", label: "Pinterest URL" },
                ] as const).map(({ key, label }) => (
                  <div key={key}>
                    <label className="block text-xs font-semibold mb-1">{label}</label>
                    <input type="url" className="input-field" value={settings[key]} onChange={(e) => setStr(key, e.target.value)} placeholder="https://..." />
                  </div>
                ))}
                <label className="flex items-center justify-between py-2 cursor-pointer">
                  <span className="text-sm">Enable WhatsApp marketing signup</span>
                  <button type="button" onClick={() => toggle("marketing_whatsapp_enabled")} className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${settings.marketing_whatsapp_enabled === "true" ? "bg-brand-pink" : "bg-gray-300"}`}>
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${settings.marketing_whatsapp_enabled === "true" ? "translate-x-6" : "translate-x-1"}`} />
                  </button>
                </label>
                <div>
                  <label className="block text-xs font-semibold mb-1">Marketing Consent Copy</label>
                  <textarea className="input-field h-20 resize-none" value={settings.marketing_whatsapp_copy} onChange={(e) => setStr("marketing_whatsapp_copy", e.target.value)} maxLength={300} />
                </div>
              </div>
            </section>

            {/* ── Payment Methods ───────────────────────────────────────── */}
            <section>
              <h2 className="text-sm font-bold uppercase tracking-widest mb-1 border-b pb-2">
                Payment Methods
              </h2>
              <p className="text-xs text-gray-400 mb-4">
                Choose which payment methods customers may select at checkout. At least one method must remain enabled.
              </p>
              <div className="divide-y border border-gray-200">
                <div className="flex items-start justify-between gap-4 p-4">
                  <div>
                    <p className="text-sm font-semibold">Pay on Delivery</p>
                    <p className="mt-1 text-xs text-gray-500">Customers pay when the order arrives.</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.payment_pod_enabled === "true"}
                    aria-label="Enable Pay on Delivery"
                    onClick={() => togglePaymentMethod("payment_pod_enabled")}
                    className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-pink ${settings.payment_pod_enabled === "true" ? "bg-brand-pink" : "bg-gray-300"}`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${settings.payment_pod_enabled === "true" ? "translate-x-6" : "translate-x-1"}`} />
                  </button>
                </div>
                <div className="flex items-start justify-between gap-4 p-4">
                  <div>
                    <p className="text-sm font-semibold">Secure Online Payment</p>
                    <p className="mt-1 text-xs text-gray-500">Enable Card &amp; Mobile Money.</p>
                    <p className={`mt-2 text-xs font-semibold ${paymentSystem.available ? "text-green-700" : "text-amber-700"}`}>
                      {paymentSystem.available
                        ? "Online payment system configured"
                        : paymentSystem.reason === "KILL_SWITCH_OFF"
                          ? "Online payment unavailable — deployment kill switch is off"
                          : "Online payment unavailable — system configuration required"}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.payment_online_enabled === "true"}
                    aria-label="Enable Card & Mobile Money"
                    onClick={() => togglePaymentMethod("payment_online_enabled")}
                    className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-pink ${settings.payment_online_enabled === "true" ? "bg-brand-pink" : "bg-gray-300"}`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${settings.payment_online_enabled === "true" ? "translate-x-6" : "translate-x-1"}`} />
                  </button>
                </div>
              </div>
            </section>

            {/* ── Delivery Fees ──────────────────────────────────────────── */}
            <section>
              <h2 className="text-sm font-bold uppercase tracking-widest mb-1 border-b pb-2">
                Delivery Fees
              </h2>
              <p className="text-xs text-gray-400 mb-4">
                Prices displayed to customers and charged at checkout (GH₵).
              </p>
              <div className="grid grid-cols-2 gap-4">
                {([
                  { key: "delivery_standard",       label: "Standard Delivery (GH₵)", hint: "2-5 business days" },
                  { key: "delivery_express",         label: "Express Delivery (GH₵)",  hint: "Same/next day — Accra only" },
                  { key: "delivery_pickup",          label: "Pickup (GH₵)",            hint: "Customer collects from office" },
                  { key: "free_delivery_threshold",  label: "Free Delivery Threshold (GH₵)", hint: "Cart value above which standard delivery is free" },
                ] as const).map(({ key, label, hint }) => (
                  <div key={key} className={key === "free_delivery_threshold" ? "col-span-2" : ""}>
                    <label className="block text-xs font-semibold mb-1">{label}</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      className="input-field"
                      value={settings[key]}
                      onChange={(e) => setNum(key, e.target.value)}
                    />
                    <p className="text-xs text-gray-400 mt-0.5">{hint}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold mb-1">Standard Delivery Estimate</label>
                  <input className="input-field" value={settings.delivery_standard_estimate} onChange={(e) => setStr("delivery_standard_estimate", e.target.value)} maxLength={160} />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Express Delivery Estimate</label>
                  <input className="input-field" value={settings.delivery_express_estimate} onChange={(e) => setStr("delivery_express_estimate", e.target.value)} maxLength={160} />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Pickup Instructions</label>
                  <input className="input-field" value={settings.pickup_instructions} onChange={(e) => setStr("pickup_instructions", e.target.value)} maxLength={300} />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Pay-on-delivery Instructions</label>
                  <input className="input-field" value={settings.pay_on_delivery_instructions} onChange={(e) => setStr("pay_on_delivery_instructions", e.target.value)} maxLength={300} />
                  <p className="mt-1 text-xs text-gray-400">Shown at checkout and in the storefront trust section. Enter only payment methods your delivery process actually accepts.</p>
                </div>
              </div>
            </section>

            {/* ── Homepage Sections ──────────────────────────────────────── */}
            <section>
              <h2 className="text-sm font-bold uppercase tracking-widest mb-1 border-b pb-2">
                Homepage Sections
              </h2>
              <p className="text-xs text-gray-400 mb-4">
                Number of products shown in each section (1–20). Changes take effect immediately.
              </p>
              <div className="grid grid-cols-2 gap-4">
                {([
                  { key: "homepage_new_in_limit",       label: "New In" },
                  { key: "homepage_trending_limit",     label: "Trending Now" },
                  { key: "homepage_hot_deals_limit",    label: "Hot Deals" },
                  { key: "homepage_influencer_limit",   label: "Influencer Picks" },
                ] as const).map(({ key, label }) => (
                  <div key={key}>
                    <label className="block text-xs font-semibold mb-1">{label}</label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      step="1"
                      className="input-field"
                      value={settings[key]}
                      onChange={(e) => setNum(key, e.target.value)}
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* ── Support Widget ─────────────────────────────────────────── */}
            <section>
              <h2 className="text-sm font-bold uppercase tracking-widest mb-4 border-b pb-2">
                Support Widget
              </h2>
              <div className="space-y-4">
                {([
                  { key: "support_widget_enabled",   label: "Show floating support button" },
                  { key: "support_whatsapp_enabled",  label: "Enable WhatsApp support" },
                  { key: "support_tawk_enabled",      label: "Enable Tawk.to live chat" },
                ] as const).map(({ key, label }) => (
                  <label key={key} className="flex items-center justify-between py-2 cursor-pointer">
                    <span className="text-sm">{label}</span>
                    <button
                      type="button"
                      onClick={() => toggle(key)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                        settings[key] === "true" ? "bg-brand-pink" : "bg-gray-300"
                      }`}
                    >
                      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        settings[key] === "true" ? "translate-x-6" : "translate-x-1"
                      }`} />
                    </button>
                  </label>
                ))}

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider mb-1">
                    Welcome Message
                  </label>
                  <input
                    type="text"
                    className="input-field"
                    value={settings.support_welcome_message}
                    onChange={(e) => setStr("support_welcome_message", e.target.value)}
                    placeholder="Hi! Need help? Send us a message and our team will respond during support hours."
                  />
                  <p className="text-xs text-gray-400 mt-1">
                    Tawk.to env vars: NEXT_PUBLIC_TAWK_PROPERTY_ID + NEXT_PUBLIC_TAWK_WIDGET_ID
                  </p>
                </div>
              </div>
            </section>

            {/* ── Footer ─────────────────────────────────────────────────── */}
            <section>
              <h2 className="text-sm font-bold uppercase tracking-widest mb-4 border-b pb-2">Footer</h2>
              <div className="space-y-4">
                {([
                  { key: "footer_show_payment_badges", label: "Show payment method badges in footer" },
                  { key: "footer_show_social",          label: "Show social links in footer" },
                ] as const).map(({ key, label }) => (
                  <label key={key} className="flex items-center justify-between py-2 cursor-pointer">
                    <span className="text-sm">{label}</span>
                    <button
                      type="button"
                      onClick={() => toggle(key)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                        settings[key] === "true" ? "bg-brand-pink" : "bg-gray-300"
                      }`}
                    >
                      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        settings[key] === "true" ? "translate-x-6" : "translate-x-1"
                      }`} />
                    </button>
                  </label>
                ))}
                <p className="text-xs text-gray-400 bg-blue-50 border border-blue-100 p-3">
                  Footer and social visibility now load from the settings API. Changes appear on the next page load; no redeploy is required.
                </p>
              </div>
            </section>

            {/* ── Photo Background Removal ───────────────────────────────── */}
            <section>
              <h2 className="text-sm font-bold uppercase tracking-widest mb-4 border-b pb-2">
                Photo Background Removal
              </h2>
              <div className="bg-gray-50 border border-gray-200 p-4 text-sm space-y-2">
                <p>Use <strong>remove.bg</strong> to automatically remove backgrounds from product images.</p>
                <ol className="list-decimal ml-4 space-y-1 text-gray-600 text-xs">
                  <li>Sign up at <strong>remove.bg</strong> (50 free images/month)</li>
                  <li>Copy your API key from the dashboard</li>
                  <li>Add <code className="bg-gray-200 px-1">REMOVE_BG_API_KEY=your_key</code> to <code>.env</code></li>
                  <li>In product management, click &quot;Remove BG&quot; on any product image</li>
                </ol>
                <p className="text-xs text-gray-400">
                  API endpoint: <code>POST /api/admin/image/remove-bg</code> — returns cleaned PNG as base64 data URL.
                </p>
              </div>
            </section>

            <div className="flex items-center gap-4 pb-10">
              <button type="submit" disabled={saving} className="btn-primary px-8 py-3">
                {saving ? "Saving..." : saved ? "Saved!" : "Save Settings"}
              </button>
              {saved && (
                <p className="flex items-center gap-1.5 text-green-600 text-sm font-semibold">
                  <Check size={15} /> All settings saved.
                </p>
              )}
              {saveError && (
                <p role="alert" className="text-sm font-semibold text-red-600">{saveError}</p>
              )}
            </div>
          </form>
        </div>
    </AdminShell>
  );
}
