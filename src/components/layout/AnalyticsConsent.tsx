"use client";

import Script from "next/script";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePublicSettings } from "@/hooks/usePublicSettings";
import { DISCOVERY_CONSENT_KEY, RECENTLY_VIEWED_KEY } from "@/lib/productDiscovery.client";

type Consent = "granted" | "denied" | null;

export default function AnalyticsConsent() {
  const settings = usePublicSettings();
  const measurementId = settings.google_analytics_id.trim();
  const [consent, setConsent] = useState<Consent>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(DISCOVERY_CONSENT_KEY);
    setConsent(stored === "granted" || stored === "denied" ? stored : null);
    setReady(true);
  }, []);

  if (!ready) return null;

  function choose(value: Exclude<Consent, null>) {
    window.localStorage.setItem(DISCOVERY_CONSENT_KEY, value);
    if (value === "denied") window.localStorage.removeItem(RECENTLY_VIEWED_KEY);
    setConsent(value);
  }

  return (
    <>
      {consent === "granted" && measurementId && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`} strategy="afterInteractive" />
          <Script id="lampsi-google-analytics" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(measurementId)},{anonymize_ip:true});`}
          </Script>
        </>
      )}
      {consent === null && (
        <div className="fixed inset-x-3 bottom-3 z-[90] mx-auto max-w-2xl border border-gray-200 bg-white p-4 shadow-2xl sm:flex sm:items-center sm:gap-4">
          <p className="flex-1 text-xs leading-relaxed text-gray-600">
            We use optional analytics to understand site performance and improve product recommendations. Essential cart and login storage works without analytics. See our <Link href="/privacy-policy" className="font-semibold underline">Privacy Policy</Link>.
          </p>
          <div className="mt-3 flex gap-2 sm:mt-0">
            <button type="button" onClick={() => choose("denied")} className="btn-outline px-4 py-2 text-xs">Decline</button>
            <button type="button" onClick={() => choose("granted")} className="btn-primary px-4 py-2 text-xs">Allow analytics</button>
          </div>
        </div>
      )}
    </>
  );
}
