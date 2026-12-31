"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Upload, Loader2, ExternalLink, AlertTriangle } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import { useAdminNotifications } from "@/components/admin/AdminNotifications";
import { GHANA_REGIONS, regionalEstimates } from "@/lib/deliveryRegions";

const LEGAL_CONTACT_SETTING_KEYS = new Set([
  "contact_email",
  "privacy_contact_email",
  "contact_phone",
  "contact_whatsapp",
  "contact_address",
  "returns_address",
  "legal_business_name",
  "legal_registration_details",
]);

interface GalleryStatus {
  enabled: boolean;
  source: "instagram" | "pinterest";
  tokenConfigured: boolean;
  configurationComplete: boolean;
  ready: boolean;
  message: string;
}

function SettingsFieldError({ name, errors }: { name: string; errors: Record<string, string> }) {
  const message = errors[name];
  return message ? <p id={`setting-${name}-error`} className="mt-1 text-xs font-semibold text-red-600">{message}</p> : null;
}

// ─── OG Image uploader — saves immediately, independent of main form ──────────
function OgImageSection() {
  const notifications = useAdminNotifications();
  const fileRef = useRef<HTMLInputElement>(null);
  const [currentUrl, setCurrentUrl] = useState<string | null>(null);
  const [uploading, setUploading]   = useState(false);
  const [error, setError]           = useState("");

  useEffect(() => {
    fetch("/api/admin/settings", { credentials: "same-origin" })
      .then((r) => {
        if (!r.ok) throw new Error("Unable to load the current sharing image.");
        return r.json();
      })
      .then(({ settings }) => { if (settings?.og_image_url) setCurrentUrl(settings.og_image_url); })
      .catch(() => {});
  }, []);

  async function handleFile(file: File) {
    setError("");
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const up = await fetch("/api/admin/upload", { method: "POST", body: form, credentials: "same-origin" });
      if (!up.ok) {
        const uploadError = await up.json().catch(() => ({}));
        throw new Error(uploadError.error || "Upload failed");
      }
      const upData = await up.json();

      const save = await fetch("/api/admin/settings", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ og_image_url: upData.url }),
      });
      if (!save.ok) throw new Error("Failed to save setting");

      setCurrentUrl(upData.url);
      notifications.success("Social sharing image saved.");
    } catch (e) {
      const message = e instanceof Error ? e.message : "Unable to save the sharing image.";
      setError(message);
      notifications.error(message);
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

          {error && <p role="alert" className="text-red-600 text-xs font-semibold">{error}</p>}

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
  header_logo_scale:       string;
  twitter_handle:          string;
  google_analytics_id:     string;
  ai_product_visualization_enabled: string;
  // Contact & legal
  contact_email:           string;
  contact_phone:           string;
  contact_whatsapp:        string;
  contact_address:         string;
  contact_hours:           string;
  returns_address:         string;
  privacy_contact_email:   string;
  legal_business_name:     string;
  legal_registration_details: string;
  returns_window_days:     string;
  refund_processing_time: string;
  legal_last_updated:      string;
  // Social
  social_instagram_url:    string;
  social_tiktok_url:       string;
  social_facebook_url:     string;
  social_snapchat_url:     string;
  social_pinterest_url:    string;
  social_gallery_enabled:  string;
  social_gallery_source:   string;
  social_gallery_account_label: string;
  social_gallery_instagram_user_id: string;
  social_gallery_pinterest_board_id: string;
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
  delivery_regional_estimates: string;
  delivery_express_estimate: string;
  pickup_instructions:      string;
  pay_on_delivery_instructions: string;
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
  header_logo_scale:       "115",
  twitter_handle:          "",
  google_analytics_id:     "",
  ai_product_visualization_enabled: "false",
  contact_email:           "",
  contact_phone:           "",
  contact_whatsapp:        "",
  contact_address:         "",
  contact_hours:           "Monday – Saturday, 8am – 8pm GMT",
  returns_address:         "",
  privacy_contact_email:   "",
  legal_business_name:     "",
  legal_registration_details: "",
  returns_window_days:     "14",
  refund_processing_time: "Approved refunds are initiated promptly after any required return is received or verified.",
  legal_last_updated:      "2026-08-25",
  social_instagram_url:    "",
  social_tiktok_url:       "",
  social_facebook_url:     "",
  social_snapchat_url:     "",
  social_pinterest_url:    "",
  social_gallery_enabled:  "false",
  social_gallery_source:   "instagram",
  social_gallery_account_label: "",
  social_gallery_instagram_user_id: "",
  social_gallery_pinterest_board_id: "",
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
  delivery_regional_estimates: "{}",
  delivery_express_estimate: "Same-day or next-business-day where available",
  pickup_instructions:      "Pickup is available after the store confirms the order is ready.",
  pay_on_delivery_instructions: "Pay when your order arrives. The store will confirm the accepted payment options before delivery.",
  // Five products in a four-column grid leaves an orphan card ending every
  // row, which reads as an unfinished shelf. Eight fills two complete rows.
  homepage_new_in_limit:    "8",
  homepage_trending_limit:  "8",
  homepage_hot_deals_limit: "8",
  homepage_influencer_limit: "8",
};

export default function SettingsPage() {
  const router = useRouter();
  const notifications = useAdminNotifications();
  const formRef = useRef<HTMLFormElement>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);
  const [saveError, setSaveError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [galleryStatus, setGalleryStatus] = useState<GalleryStatus | null>(null);

  const [maintenance, setMaintenance]       = useState(false);
  const [maintenanceLoading, setMaintLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadSettings() {
      try {
        const [settingsResponse, maintenanceResponse] = await Promise.all([
          fetch("/api/admin/settings", { credentials: "same-origin" }),
          fetch("/api/admin/maintenance", { credentials: "same-origin" }),
        ]);
        if (settingsResponse.status === 401 || maintenanceResponse.status === 401) {
          router.replace("/admin/login?next=%2Fadmin%2Fsettings");
          return;
        }
        if (!settingsResponse.ok || !maintenanceResponse.ok) throw new Error("Unable to load Site Settings.");
        const [{ settings: savedSettings, socialGalleryStatus }, { maintenance: maintenanceMode }] = await Promise.all([
          settingsResponse.json(),
          maintenanceResponse.json(),
        ]);
        if (!active) return;
        setSettings({ ...DEFAULTS, ...savedSettings });
        setGalleryStatus(socialGalleryStatus ?? null);
        setMaintenance(Boolean(maintenanceMode));
      } catch (caught) {
        if (active) notifications.error(caught instanceof Error ? caught.message : "Unable to load Site Settings.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadSettings();
    return () => { active = false; };
  }, [notifications, router]);

  async function toggleMaintenance() {
    const next = !maintenance;
    if (next && !confirm("Put the store in maintenance mode? Visitors will see a maintenance page until you turn it off.")) return;
    setMaintLoading(true);
    try {
      const response = await fetch("/api/admin/maintenance", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ maintenance: next }),
      });
      if (response.status === 401) {
        router.replace("/admin/login?next=%2Fadmin%2Fsettings");
        return;
      }
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.error || "Unable to update maintenance mode.");
      }
      setMaintenance(next);
      notifications.success(next ? "Maintenance mode enabled." : "Store is live again.");
    } catch (caught) {
      notifications.error(caught instanceof Error ? caught.message : "Unable to update maintenance mode.");
    } finally {
      setMaintLoading(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveError("");
    setFieldErrors({});
    try {
      const response = await fetch("/api/admin/settings", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(
          Object.entries(settings).filter(([key]) => !LEGAL_CONTACT_SETTING_KEYS.has(key))
        )),
      });
      if (response.status === 401) {
        notifications.warning("Your Admin session expired. Sign in again to save changes.");
        router.replace("/admin/login?next=%2Fadmin%2Fsettings");
        return;
      }
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        const message = payload.error || "Unable to save settings.";
        const nextErrors = payload.fieldErrors && typeof payload.fieldErrors === "object" ? payload.fieldErrors : {};
        setSaveError(message);
        setFieldErrors(nextErrors);
        notifications.error(message);
        const firstKey = Object.keys(nextErrors)[0];
        if (firstKey) {
          window.requestAnimationFrame(() => {
            const control = formRef.current?.elements.namedItem(firstKey);
            if (control instanceof HTMLElement) control.focus();
          });
        }
        return;
      }
      const payload = await response.json().catch(() => ({}));
      setGalleryStatus(payload.socialGalleryStatus ?? null);
      window.dispatchEvent(new Event("lampsi-settings-updated"));
      notifications.success("Site Settings saved.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to save settings.";
      setSaveError(message);
      notifications.error(message);
    } finally {
      setSaving(false);
    }
  }

  function toggle(key: keyof Settings) {
    setSettings((s) => ({ ...s, [key]: s[key] === "true" ? "false" : "true" }));
    clearFieldError(key);
  }

  function setNum(key: keyof Settings, value: string) {
    if (value === "" || /^\d*\.?\d*$/.test(value)) {
      setSettings((s) => ({ ...s, [key]: value }));
      clearFieldError(key);
    }
  }

  function setStr(key: keyof Settings, value: string) {
    setSettings((s) => ({ ...s, [key]: value }));
    if (key.startsWith("social_gallery_") || key === "social_instagram_url" || key === "social_pinterest_url") {
      setGalleryStatus(null);
    }
    clearFieldError(key);
  }

  function clearFieldError(key: keyof Settings) {
    setFieldErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
    setSaveError("");
  }

  function fieldProps(key: keyof Settings) {
    const invalid = Boolean(fieldErrors[key]);
    return {
      id: `setting-${key}`,
      name: key,
      "aria-invalid": invalid || undefined,
      "aria-describedby": invalid ? `setting-${key}-error` : undefined,
    };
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

          <Link href="/admin/settings/legal" className="mb-8 flex min-h-11 items-center justify-between gap-4 border border-brand-gold/40 bg-brand-gold/10 px-4 py-3 text-sm font-bold text-brand-black transition-colors hover:border-brand-gold">
            <span><span className="block">Legal &amp; Policies</span><span className="mt-0.5 block text-xs font-normal text-gray-600">Edit Terms, Delivery, Refund &amp; Cancellation, Privacy, and their contact details.</span></span>
            <ExternalLink size={16} className="shrink-0" aria-hidden="true" />
          </Link>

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

          <form ref={formRef} onSubmit={handleSave} className="space-y-10 mt-10" noValidate>
            {saveError && (
              <div role="alert" className="border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
                {saveError}
              </div>
            )}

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
                    <label htmlFor="setting-site_name" className="block text-xs font-semibold mb-1">Site Name</label>
                    <input
                      type="text"
                      {...fieldProps("site_name")}
                      className="input-field"
                      value={settings.site_name}
                      onChange={(e) => setStr("site_name", e.target.value)}
                      placeholder="LAMPSI"
                    />
                    <p className="text-xs text-gray-400 mt-0.5">Appears in browser tabs and search results</p>
                  </div>
                  <div>
                    <label htmlFor="setting-site_tagline" className="block text-xs font-semibold mb-1">Tagline</label>
                    <input
                      type="text"
                      {...fieldProps("site_tagline")}
                      className="input-field"
                      value={settings.site_tagline}
                      onChange={(e) => setStr("site_tagline", e.target.value)}
                      placeholder="Ghana's Hottest Fashion Drop"
                    />
                    <p className="text-xs text-gray-400 mt-0.5">Used in homepage hero and page titles</p>
                  </div>
                </div>

                <div>
                  <label htmlFor="setting-meta_description" className="block text-xs font-semibold mb-1">Meta Description</label>
                  <textarea
                    {...fieldProps("meta_description")}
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
                    <label htmlFor="setting-favicon_url" className="block text-xs font-semibold mb-1">Favicon URL</label>
                    <input
                      type="url"
                      {...fieldProps("favicon_url")}
                      className="input-field"
                      value={settings.favicon_url}
                      onChange={(e) => setStr("favicon_url", e.target.value)}
                      placeholder="https://... or /favicon.ico"
                    />
                    <SettingsFieldError name="favicon_url" errors={fieldErrors} />
                    <p className="text-xs text-gray-400 mt-0.5">Browser tab icon (ICO, PNG, or SVG)</p>
                  </div>
                  <div>
                    <label htmlFor="setting-twitter_handle" className="block text-xs font-semibold mb-1">Twitter / X Handle</label>
                    <input
                      type="text"
                      {...fieldProps("twitter_handle")}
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
                    <label htmlFor="setting-logo_url" className="block text-xs font-semibold mb-1">Logo URL (light bg)</label>
                    <input
                      type="url"
                      {...fieldProps("logo_url")}
                      className="input-field"
                      value={settings.logo_url}
                      onChange={(e) => setStr("logo_url", e.target.value)}
                      placeholder="https://... or /logo.svg"
                    />
                    <SettingsFieldError name="logo_url" errors={fieldErrors} />
                    <p className="text-xs text-gray-400 mt-0.5">Shown on white/light backgrounds</p>
                  </div>
                  <div>
                    <label htmlFor="setting-logo_dark_url" className="block text-xs font-semibold mb-1">Logo URL (dark bg)</label>
                    <input
                      type="url"
                      {...fieldProps("logo_dark_url")}
                      className="input-field"
                      value={settings.logo_dark_url}
                      onChange={(e) => setStr("logo_dark_url", e.target.value)}
                      placeholder="https://... or /logo-white.svg"
                    />
                    <SettingsFieldError name="logo_dark_url" errors={fieldErrors} />
                    <p className="text-xs text-gray-400 mt-0.5">Shown on dark backgrounds (header/footer)</p>
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between gap-4">
                    <label htmlFor="setting-header_logo_scale" className="text-xs font-semibold">Header logo scale</label>
                    <output htmlFor="setting-header_logo_scale" className="text-xs font-bold tabular-nums text-gray-600">{settings.header_logo_scale}%</output>
                  </div>
                  <input
                    type="range"
                    {...fieldProps("header_logo_scale")}
                    min="80"
                    max="140"
                    step="1"
                    value={settings.header_logo_scale}
                    onChange={(event) => setNum("header_logo_scale", event.target.value)}
                    className="w-full accent-brand-pink"
                  />
                  <SettingsFieldError name="header_logo_scale" errors={fieldErrors} />
                  <p className="mt-1 text-xs text-gray-400">Scales the logo from 80% to 140% without changing the header height or navigation alignment.</p>
                </div>

                <div>
                  <label htmlFor="setting-google_analytics_id" className="block text-xs font-semibold mb-1">Google Analytics Measurement ID</label>
                  <input
                    type="text"
                    {...fieldProps("google_analytics_id")}
                    className="input-field"
                    value={settings.google_analytics_id}
                    onChange={(e) => setStr("google_analytics_id", e.target.value)}
                    placeholder="G-XXXXXXXXXX"
                  />
                  <SettingsFieldError name="google_analytics_id" errors={fieldErrors} />
                  <p className="text-xs text-gray-400 mt-0.5">
                    Paste your GA4 Measurement ID. Leave blank to disable analytics.
                    Also set <code className="bg-gray-100 px-1">NEXT_PUBLIC_GA_ID</code> in .env for build-time use.
                  </p>
                </div>

                <div className="border border-gray-200 bg-gray-50 p-4">
                  <div className="flex items-center justify-between gap-4">
                    <span><span className="block text-sm font-bold">AI product visualization</span><span className="mt-1 block text-xs leading-relaxed text-gray-500">Show the optional “View on AI Model” action. Disabled by default; requires server-only OpenAI and Blob credentials.</span></span>
                    <button type="button" {...fieldProps("ai_product_visualization_enabled")} onClick={() => toggle("ai_product_visualization_enabled")} aria-label="Enable AI product visualization" aria-pressed={settings.ai_product_visualization_enabled === "true"} className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black focus-visible:ring-offset-2 ${settings.ai_product_visualization_enabled === "true" ? "bg-brand-pink" : "bg-gray-300"}`}><span className={`inline-block h-5 w-5 rounded-full bg-white transition-transform ${settings.ai_product_visualization_enabled === "true" ? "translate-x-6" : "translate-x-1"}`} /></button>
                  </div>
                  <SettingsFieldError name="ai_product_visualization_enabled" errors={fieldErrors} />
                  <p className="mt-2 text-[11px] text-gray-400">Uses <code>OPENAI_PRODUCT_VISUAL_MODEL</code> server-side. Enabling is blocked until <code>OPENAI_API_KEY</code> and <code>BLOB_READ_WRITE_TOKEN</code> are configured.</p>
                </div>
              </div>
            </section>

            {/* ── Business Contact & Legal ─────────────────────────────── */}
            <section>
              <h2 className="text-sm font-bold uppercase tracking-widest mb-1 border-b pb-2">
                Business Contact &amp; Legal
              </h2>
              <p className="text-xs text-gray-400 mb-4">Support hours and the optional store return window remain here. Verified identity, addresses, and direct contact methods are managed with the public policies.</p>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="setting-contact_hours" className="block text-xs font-semibold mb-1">Support Hours</label>
                  <input type="text" {...fieldProps("contact_hours")} className="input-field" value={settings.contact_hours} onChange={(e) => setStr("contact_hours", e.target.value)} />
                </div>
                <div>
                  <label htmlFor="setting-returns_window_days" className="block text-xs font-semibold mb-1">Return Request Window (days)</label>
                  <input type="number" {...fieldProps("returns_window_days")} min="14" max="90" step="1" className="input-field" value={settings.returns_window_days} onChange={(e) => setNum("returns_window_days", e.target.value)} />
                  <SettingsFieldError name="returns_window_days" errors={fieldErrors} />
                </div>
                <div className="sm:col-span-2 border border-gray-200 bg-gray-50 p-4">
                  <p className="text-xs leading-5 text-gray-600">
                    Verified identity, addresses, direct contact methods, and policy content are managed in{" "}
                    <Link href="/admin/settings/legal" className="font-semibold text-gray-900 underline underline-offset-2">
                      Legal &amp; Policies
                    </Link>
                    . Policy timestamps update automatically when relevant details are saved.
                  </p>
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
                    <label htmlFor={`setting-${key}`} className="block text-xs font-semibold mb-1">{label}</label>
                    <input type="url" {...fieldProps(key)} className="input-field" value={settings[key]} onChange={(e) => setStr(key, e.target.value)} placeholder="https://..." />
                    <SettingsFieldError name={key} errors={fieldErrors} />
                  </div>
                ))}
                <div className="border border-gray-200 bg-gray-50 p-4 space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h3 className="text-sm font-black uppercase tracking-wider">Homepage Social Gallery</h3>
                      <p className="mt-1 text-xs leading-5 text-gray-500">Show up to 6 real posts from one official provider. If the provider is unavailable, the section stays hidden.</p>
                    </div>
                    <button
                      type="button"
                      {...fieldProps("social_gallery_enabled")}
                      onClick={() => toggle("social_gallery_enabled")}
                      aria-label="Enable homepage social gallery"
                      aria-pressed={settings.social_gallery_enabled === "true"}
                      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black focus-visible:ring-offset-2 ${settings.social_gallery_enabled === "true" ? "bg-brand-pink" : "bg-gray-300"}`}
                    >
                      <span className={`inline-block h-5 w-5 rounded-full bg-white transition-transform ${settings.social_gallery_enabled === "true" ? "translate-x-6" : "translate-x-1"}`} />
                    </button>
                  </div>
                  <SettingsFieldError name="social_gallery_enabled" errors={fieldErrors} />

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="setting-social_gallery_source" className="block text-xs font-semibold mb-1">Gallery Source</label>
                      <select
                        {...fieldProps("social_gallery_source")}
                        className="input-field"
                        value={settings.social_gallery_source}
                        onChange={(event) => setStr("social_gallery_source", event.target.value)}
                      >
                        <option value="instagram">Instagram</option>
                        <option value="pinterest">Pinterest</option>
                      </select>
                      <SettingsFieldError name="social_gallery_source" errors={fieldErrors} />
                    </div>
                    <div>
                      <label htmlFor="setting-social_gallery_account_label" className="block text-xs font-semibold mb-1">Public Account Label</label>
                      <input
                        type="text"
                        {...fieldProps("social_gallery_account_label")}
                        className="input-field"
                        value={settings.social_gallery_account_label}
                        onChange={(event) => setStr("social_gallery_account_label", event.target.value)}
                        placeholder={settings.social_gallery_source === "pinterest" ? "LAMPSI on Pinterest" : "@lampsi.gh"}
                        maxLength={80}
                      />
                      <SettingsFieldError name="social_gallery_account_label" errors={fieldErrors} />
                    </div>
                  </div>

                  {settings.social_gallery_source === "instagram" && (
                    <div>
                      <label htmlFor="setting-social_gallery_instagram_user_id" className="block text-xs font-semibold mb-1">Instagram Professional Account ID</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        {...fieldProps("social_gallery_instagram_user_id")}
                        className="input-field"
                        value={settings.social_gallery_instagram_user_id}
                        onChange={(event) => setStr("social_gallery_instagram_user_id", event.target.value)}
                        placeholder="Numeric Instagram user ID"
                      />
                      <SettingsFieldError name="social_gallery_instagram_user_id" errors={fieldErrors} />
                    </div>
                  )}

                  {settings.social_gallery_source === "pinterest" && (
                    <div>
                      <label htmlFor="setting-social_gallery_pinterest_board_id" className="block text-xs font-semibold mb-1">Pinterest Board ID</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        {...fieldProps("social_gallery_pinterest_board_id")}
                        className="input-field"
                        value={settings.social_gallery_pinterest_board_id}
                        onChange={(event) => setStr("social_gallery_pinterest_board_id", event.target.value)}
                        placeholder="Numeric board ID"
                      />
                      <SettingsFieldError name="social_gallery_pinterest_board_id" errors={fieldErrors} />
                    </div>
                  )}

                  <div className={`border px-3 py-2 text-xs font-semibold ${galleryStatus?.ready ? "border-green-200 bg-green-50 text-green-800" : settings.social_gallery_enabled === "true" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-gray-200 bg-white text-gray-600"}`} role="status">
                    {galleryStatus?.message ?? "Save Settings to check the provider configuration."}
                  </div>
                  <p className="text-xs leading-5 text-gray-500">
                    Server-only environment variable: <code className="bg-white px-1 font-mono">{settings.social_gallery_source === "pinterest" ? "PINTEREST_GALLERY_ACCESS_TOKEN" : "INSTAGRAM_GALLERY_ACCESS_TOKEN"}</code>. Instagram also accepts an optional <code className="bg-white px-1 font-mono">INSTAGRAM_GALLERY_API_VERSION</code> override. Tokens are never saved in Site Settings or sent to the browser.
                  </p>
                </div>
                <label className="flex items-center justify-between py-2 cursor-pointer">
                  <span className="text-sm">Enable WhatsApp marketing signup</span>
                  <button type="button" {...fieldProps("marketing_whatsapp_enabled")} onClick={() => toggle("marketing_whatsapp_enabled")} aria-label="Enable WhatsApp marketing signup" aria-pressed={settings.marketing_whatsapp_enabled === "true"} className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black focus-visible:ring-offset-2 ${settings.marketing_whatsapp_enabled === "true" ? "bg-brand-pink" : "bg-gray-300"}`}>
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${settings.marketing_whatsapp_enabled === "true" ? "translate-x-6" : "translate-x-1"}`} />
                  </button>
                </label>
                <SettingsFieldError name="marketing_whatsapp_enabled" errors={fieldErrors} />
                <div>
                  <label htmlFor="setting-marketing_whatsapp_copy" className="block text-xs font-semibold mb-1">Marketing Consent Copy</label>
                  <textarea {...fieldProps("marketing_whatsapp_copy")} className="input-field h-20 resize-none" value={settings.marketing_whatsapp_copy} onChange={(e) => setStr("marketing_whatsapp_copy", e.target.value)} maxLength={300} />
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
              <div className="grid gap-4 sm:grid-cols-2">
                {([
                  { key: "delivery_standard",       label: "Standard Delivery (GH₵)", hint: "2-5 business days" },
                  { key: "delivery_express",         label: "Express Delivery (GH₵)",  hint: "Same/next day — Accra only" },
                  { key: "delivery_pickup",          label: "Pickup (GH₵)",            hint: "Customer collects from office" },
                  { key: "free_delivery_threshold",  label: "Free Delivery Threshold (GH₵)", hint: "Cart value above which standard delivery is free" },
                ] as const).map(({ key, label, hint }) => (
                  <div key={key} className={key === "free_delivery_threshold" ? "sm:col-span-2" : ""}>
                    <label htmlFor={`setting-${key}`} className="block text-xs font-semibold mb-1">{label}</label>
                    <input
                      type="number"
                      {...fieldProps(key)}
                      min="0"
                      step="0.5"
                      className="input-field"
                      value={settings[key]}
                      onChange={(e) => setNum(key, e.target.value)}
                    />
                    <SettingsFieldError name={key} errors={fieldErrors} />
                    <p className="text-xs text-gray-400 mt-0.5">{hint}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="setting-delivery_standard_estimate" className="block text-xs font-semibold mb-1">Standard Delivery Estimate</label>
                  <input {...fieldProps("delivery_standard_estimate")} className="input-field" value={settings.delivery_standard_estimate} onChange={(e) => setStr("delivery_standard_estimate", e.target.value)} maxLength={160} />
                </div>
                <div>
                  <label htmlFor="setting-delivery_express_estimate" className="block text-xs font-semibold mb-1">Express Delivery Estimate</label>
                  <input {...fieldProps("delivery_express_estimate")} className="input-field" value={settings.delivery_express_estimate} onChange={(e) => setStr("delivery_express_estimate", e.target.value)} maxLength={160} />
                </div>
                <details className="border-y py-3 sm:col-span-2">
                  <summary className="cursor-pointer text-sm font-semibold">Standard delivery by region</summary>
                  <p className="mt-2 text-xs text-gray-600">Add confirmed delivery windows for products and checkout. Blank regions use the general estimate. These entries do not change fees.</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {GHANA_REGIONS.map(region => {
                      const entries = regionalEstimates(settings.delivery_regional_estimates) ?? {};
                      return <label key={region} className="text-xs font-semibold">{region}
                        <input className="input-field mt-1 w-full" maxLength={80} value={entries[region] ?? ""} placeholder="General estimate"
                          onChange={e => setStr("delivery_regional_estimates", JSON.stringify({ ...entries, [region]: e.target.value }))} />
                      </label>;
                    })}
                  </div>
                  <SettingsFieldError name="delivery_regional_estimates" errors={fieldErrors} />
                </details>
                <div className="sm:col-span-2">
                  <label htmlFor="setting-pickup_instructions" className="block text-xs font-semibold mb-1">Pickup Instructions</label>
                  <input {...fieldProps("pickup_instructions")} className="input-field" value={settings.pickup_instructions} onChange={(e) => setStr("pickup_instructions", e.target.value)} maxLength={300} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="setting-pay_on_delivery_instructions" className="block text-xs font-semibold mb-1">Pay-on-delivery Instructions</label>
                  <input {...fieldProps("pay_on_delivery_instructions")} className="input-field" value={settings.pay_on_delivery_instructions} onChange={(e) => setStr("pay_on_delivery_instructions", e.target.value)} maxLength={300} />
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
              <div className="grid gap-4 sm:grid-cols-2">
                {([
                  { key: "homepage_new_in_limit",       label: "New In" },
                  { key: "homepage_trending_limit",     label: "Trending Now" },
                  { key: "homepage_hot_deals_limit",    label: "Hot Deals" },
                  { key: "homepage_influencer_limit",   label: "Influencer Picks" },
                ] as const).map(({ key, label }) => (
                  <div key={key}>
                    <label htmlFor={`setting-${key}`} className="block text-xs font-semibold mb-1">{label}</label>
                    <input
                      type="number"
                      {...fieldProps(key)}
                      min="1"
                      max="20"
                      step="1"
                      className="input-field"
                      value={settings[key]}
                      onChange={(e) => setNum(key, e.target.value)}
                    />
                    <SettingsFieldError name={key} errors={fieldErrors} />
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
                  <div key={key}>
                    <label className="flex items-center justify-between py-2 cursor-pointer">
                      <span className="text-sm">{label}</span>
                      <button
                        type="button"
                        {...fieldProps(key)}
                        onClick={() => toggle(key)}
                        aria-label={label}
                        aria-pressed={settings[key] === "true"}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black focus-visible:ring-offset-2 ${
                          settings[key] === "true" ? "bg-brand-pink" : "bg-gray-300"
                        }`}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          settings[key] === "true" ? "translate-x-6" : "translate-x-1"
                        }`} />
                      </button>
                    </label>
                    <SettingsFieldError name={key} errors={fieldErrors} />
                  </div>
                ))}

                <div>
                  <label htmlFor="setting-support_welcome_message" className="block text-xs font-semibold uppercase tracking-wider mb-1">
                    Welcome Message
                  </label>
                  <input
                    type="text"
                    {...fieldProps("support_welcome_message")}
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
                      {...fieldProps(key)}
                      onClick={() => toggle(key)}
                      aria-label={label}
                      aria-pressed={settings[key] === "true"}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black focus-visible:ring-offset-2 ${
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
                <p>Background removal uses the selected server-side provider; remove.bg remains the default until a preview-only fal pilot is approved.</p>
                <ol className="list-decimal ml-4 space-y-1 text-gray-600 text-xs">
                  <li>For the fal pilot, fund your fal account and set <code>FAL_KEY</code> server-side in the preview environment.</li>
                  <li>Set <code>BACKGROUND_REMOVAL_PROVIDER=fal</code> only after confirming account access and output quality; otherwise the legacy route needs <code>REMOVE_BG_API_KEY</code>.</li>
                  <li>In product management, click &quot;Remove BG&quot; on any product image</li>
                </ol>
                <p className="text-xs text-gray-400">
                  API endpoint: <code>POST /api/admin/image/remove-bg</code> — stores a transparent WebP and returns its public Blob URL. fal output resolution varies; compare test images before switching.
                </p>
              </div>
            </section>

            <div className="flex items-center gap-4 pb-10">
              <button type="submit" disabled={saving} className="btn-primary px-8 py-3">
                {saving ? "Saving..." : "Save Settings"}
              </button>
            </div>
          </form>
        </div>
    </AdminShell>
  );
}
