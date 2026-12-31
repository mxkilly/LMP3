"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { MessageCircle, X, ExternalLink } from "lucide-react";
import { usePublicSettings } from "@/hooks/usePublicSettings";
import { normalizeWhatsAppNumber, settingBoolean } from "@/lib/publicSettings";

function WhatsAppIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z" />
    </svg>
  );
}

function ChatIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

declare global {
  interface Window {
    Tawk_API?: { toggle?: () => void };
  }
}

export default function SupportWidget({ hideOnMobile = false }: { hideOnMobile?: boolean }) {
  const settings = usePublicSettings();
  const [open, setOpen] = useState(false);
  const [tawkLoaded, setTawkLoaded] = useState(false);

  const propertyId = process.env.NEXT_PUBLIC_TAWK_PROPERTY_ID;
  const widgetId = process.env.NEXT_PUBLIC_TAWK_WIDGET_ID;
  const waNumber = normalizeWhatsAppNumber(
    settings.contact_whatsapp || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER
  );
  const widgetEnabled = settingBoolean(settings.support_widget_enabled, true);
  const whatsappEnabled = settingBoolean(settings.support_whatsapp_enabled, true) && Boolean(waNumber);
  const hasTawk =
    settingBoolean(settings.support_tawk_enabled, false) &&
    Boolean(propertyId && widgetId);

  useEffect(() => {
    if (!widgetEnabled || !hasTawk) return;
    if (document.querySelector('script[src*="embed.tawk.to"]')) {
      setTawkLoaded(true);
      return;
    }
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://embed.tawk.to/${propertyId}/${widgetId}`;
    script.charset = "UTF-8";
    script.setAttribute("crossorigin", "*");
    script.onload = () => setTawkLoaded(true);
    document.head.appendChild(script);
  }, [hasTawk, propertyId, widgetEnabled, widgetId]);

  if (!widgetEnabled || (!whatsappEnabled && !hasTawk)) return null;

  const waUrl = whatsappEnabled
    ? `https://wa.me/${waNumber}?text=${encodeURIComponent(
        `Hi ${settings.site_name}, I need help.`
      )}`
    : "";

  function handleLiveChat() {
    if (hasTawk && tawkLoaded) {
      window.Tawk_API?.toggle?.();
      setOpen(false);
    }
  }

  return (
    <div
      className={`peer fixed bottom-20 right-4 z-40 flex-col items-end gap-2 lg:bottom-6 ${hideOnMobile ? "hidden lg:flex" : "flex"}`}
      data-floating-control-open={open}
    >
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.94 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="mb-2 w-64 overflow-hidden rounded-sm border border-white/10 bg-[#0d0d0d]/95 shadow-2xl backdrop-blur-xl"
          >
            <div className="border-b border-white/10 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-brand-gold">Support</p>
              <p className="mt-0.5 text-xs text-white/55">{settings.support_welcome_message}</p>
              {settings.contact_hours && (
                <p className="mt-1 text-[10px] text-white/35">{settings.contact_hours}</p>
              )}
            </div>

            <div className="space-y-1 p-2">
              {hasTawk && (
                <button
                  type="button"
                  onClick={handleLiveChat}
                  disabled={!tawkLoaded}
                  className="group flex w-full cursor-pointer items-center gap-3 rounded-sm px-3 py-2.5 text-left text-white transition-colors hover:bg-white/5 disabled:cursor-wait disabled:opacity-50"
                >
                  <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-brand-pink/15 text-brand-pink transition-colors group-hover:bg-brand-pink/25">
                    <ChatIcon />
                  </span>
                  <div>
                    <p className="text-xs font-bold">Live Chat</p>
                    <p className="text-[10px] text-white/40">{tawkLoaded ? "Chat with us now" : "Loading chat…"}</p>
                  </div>
                  <ExternalLink size={12} className="ml-auto text-white/20" />
                </button>
              )}

              {whatsappEnabled && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className="group flex w-full cursor-pointer items-center gap-3 rounded-sm px-3 py-2.5 text-left transition-colors hover:bg-white/5"
                >
                  <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-green-500/15 text-green-400 transition-colors group-hover:bg-green-500/25">
                    <WhatsAppIcon />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-white">WhatsApp</p>
                    <p className="text-[10px] text-white/40">+{waNumber}</p>
                  </div>
                  <ExternalLink size={12} className="ml-auto text-white/20" />
                </a>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        onClick={() => setOpen((value) => !value)}
        whileTap={{ scale: 0.92 }}
        whileHover={{ scale: 1.05 }}
        className="support-fab flex h-[52px] w-[52px] cursor-pointer items-center justify-center rounded-full text-white shadow-xl"
        style={{
          background: open ? "#1a1a1a" : "linear-gradient(135deg, #E91E8C 0%, #C01A75 100%)",
          boxShadow: open ? "0 4px 20px rgba(0,0,0,0.4)" : "0 4px 20px rgba(233,30,140,0.4)",
          border: open ? "1px solid rgba(255,255,255,0.1)" : "none",
        }}
        aria-label={open ? "Close support menu" : "Open support menu"}
        aria-expanded={open}
      >
        {open ? <X size={22} /> : <MessageCircle size={22} />}
      </motion.button>
    </div>
  );
}
