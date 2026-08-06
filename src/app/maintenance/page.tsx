import type { Metadata } from "next";
import { getPublicSettings } from "@/lib/siteSettings.server";
import { normalizeWhatsAppNumber } from "@/lib/publicSettings";

export const metadata: Metadata = { title: "Under Maintenance", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function MaintenancePage() {
  const settings = await getPublicSettings();
  const whatsapp = normalizeWhatsAppNumber(settings.contact_whatsapp || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-brand-black px-6 text-center">
      <div className="relative mb-8"><div className="flex h-20 w-20 items-center justify-center rounded-full border border-brand-gold/20 bg-brand-gold/10"><svg className="h-9 w-9 text-brand-gold" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" /></svg></div><span className="absolute -right-1 -top-1 h-3 w-3 animate-ping rounded-full bg-brand-pink" /><span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-brand-pink" /></div>
      <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.35em] text-brand-gold">We&apos;ll be back soon</p>
      <h1 className="mb-4 text-3xl font-black uppercase leading-tight text-white sm:text-4xl">Under<br /><span className="text-brand-gold">Maintenance</span></h1>
      <p className="mb-8 max-w-xs text-sm leading-relaxed text-gray-500">We&apos;re making improvements to the shopping experience. Please check back shortly.</p>
      {whatsapp && <a href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hi ${settings.site_name}, I need support while the store is under maintenance.`)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 border border-white/10 px-4 py-2 text-xs text-white/60 transition-colors hover:border-white/30 hover:text-white">Contact Support</a>}
      <div className="mt-16 text-[10px] font-black uppercase tracking-[0.2em] text-gray-700">{settings.site_name}</div>
    </div>
  );
}
