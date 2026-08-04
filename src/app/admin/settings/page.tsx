"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Upload, Check, Loader2, ExternalLink, AlertTriangle } from "lucide-react";
import AdminNav from "@/components/admin/AdminNav";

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
  // Homepage
  homepage_new_in_limit:    string;
  homepage_trending_limit:  string;
  homepage_hot_deals_limit: string;
  homepage_influencer_limit: string;
}

const DEFAULTS: Settings = {
  site_name:               "LAMPSI",
  site_tagline:            "Ghana's Hottest Fashion Drop",
  meta_description:        "Shop the latest trends in women's, men's, and kids' fashion. Fast delivery across Ghana. Pay with cash or MoMo on delivery. Free returns.",
  favicon_url:             "",
  logo_url:                "",
  logo_dark_url:           "",
  twitter_handle:          "",
  google_analytics_id:     "",
  support_widget_enabled:   "true",
  support_whatsapp_enabled: "true",
  support_tawk_enabled:     "false",
  support_welcome_message:  "Hi! Need help? We reply in under 5 minutes.",
  footer_show_payment_badges: "false",
  footer_show_social:       "true",
  delivery_standard:        "25",
  delivery_express:         "50",
  delivery_pickup:          "0",
  free_delivery_threshold:  "300",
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

  const [maintenance, setMaintenance]       = useState(false);
  const [maintenanceLoading, setMaintLoading] = useState(false);

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then(({ settings: s }) => setSettings({ ...DEFAULTS, ...s }))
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
    await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  function toggle(key: keyof Settings) {
    setSettings((s) => ({ ...s, [key]: s[key] === "true" ? "false" : "true" }));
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
      <div className="flex min-h-screen">
        <AdminNav />
        <main className="flex-1 p-8">
          <div className="text-gray-400 text-sm">Loading settings...</div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <AdminNav />
      <main className="flex-1 p-8 overflow-auto">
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
                    placeholder="Hi! Need help? We reply in under 5 minutes."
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
                  <strong>Note:</strong> Footer payment badge visibility requires a server restart after saving
                  (or set NEXT_PUBLIC_FOOTER_SHOW_PAYMENT=true in .env for immediate effect).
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
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
