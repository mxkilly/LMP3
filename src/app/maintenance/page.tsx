import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Under Maintenance | LAMPSI",
  robots: "noindex, nofollow",
};

export default function MaintenancePage() {
  return (
    <div className="min-h-screen bg-brand-black flex flex-col items-center justify-center px-6 text-center">
      {/* Animated wrench icon */}
      <div className="mb-8 relative">
        <div className="w-20 h-20 rounded-full bg-brand-gold/10 border border-brand-gold/20 flex items-center justify-center">
          <svg
            className="w-9 h-9 text-brand-gold"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
          </svg>
        </div>
        <span className="absolute -top-1 -right-1 w-3 h-3 bg-brand-pink rounded-full animate-ping" />
        <span className="absolute -top-1 -right-1 w-3 h-3 bg-brand-pink rounded-full" />
      </div>

      <p className="text-brand-gold text-[10px] font-bold uppercase tracking-[0.35em] mb-3">
        We&apos;ll be back soon
      </p>
      <h1 className="text-3xl sm:text-4xl font-black uppercase text-white mb-4 leading-tight">
        Under<br />
        <span className="text-brand-gold">Maintenance</span>
      </h1>
      <p className="text-gray-500 text-sm max-w-xs leading-relaxed mb-8">
        We&apos;re making improvements to bring you an even better shopping experience.
        Check back in a few minutes.
      </p>

      <div className="flex flex-col items-center gap-2">
        <p className="text-xs text-gray-600">Questions? Reach us on WhatsApp</p>
        <a
          href={`https://wa.me/${process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.replace(/\D/g, "") ?? "233000000000"}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 border border-white/10 text-white/60 hover:text-white hover:border-white/30 text-xs px-4 py-2 transition-colors"
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
            <path d="M12 0C5.373 0 0 5.373 0 12c0 2.122.553 4.112 1.52 5.842L0 24l6.335-1.502A11.942 11.942 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.9 0-3.676-.513-5.2-1.407l-.374-.22-3.862.916.977-3.771-.243-.386A9.944 9.944 0 0 1 2 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z" />
          </svg>
          Contact Support
        </a>
      </div>

      <div className="mt-16 text-[10px] text-gray-800 font-black tracking-[0.2em] uppercase">
        LAMPSI
      </div>
    </div>
  );
}
