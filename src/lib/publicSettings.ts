export const PUBLIC_SETTING_DEFAULTS = {
  site_name: "LAMPSI",
  site_tagline: "Ghana's Hottest Fashion Drop",
  meta_description:
    "Shop the latest trends in women's, men's, and kids' fashion. Fast delivery across Ghana. Pay on delivery.",
  og_image_url: "/og-image.svg",
  favicon_url: "/brand/lampsi-mark.png",
  logo_url: "/brand/lampsi-logo.png",
  logo_dark_url: "/brand/lampsi-logo.png",
  header_logo_scale: "115",
  twitter_handle: "",
  google_analytics_id: "",

  contact_email: "",
  contact_phone: "",
  contact_whatsapp: "",
  contact_address: "",
  contact_hours: "Monday – Saturday, 8am – 8pm GMT",
  returns_address: "",
  privacy_contact_email: "",
  legal_business_name: "",
  legal_registration_details: "",
  returns_window_days: "14",
  refund_processing_time: "Approved refunds are initiated promptly after any required return is received or verified.",
  legal_last_updated: "2026-08-25",

  support_widget_enabled: "true",
  support_whatsapp_enabled: "true",
  support_tawk_enabled: "false",
  support_welcome_message: "Hi! Need help? Send us a message and our team will respond during support hours.",

  footer_show_payment_badges: "false",
  footer_show_social: "true",

  delivery_standard: "25",
  delivery_express: "50",
  delivery_pickup: "0",
  free_delivery_threshold: "300",
  delivery_standard_estimate: "Estimated 2–5 business days",
  delivery_regional_estimates: "{}",
  delivery_express_estimate: "Same-day or next-business-day where available",
  pickup_instructions: "Pickup is available after the store confirms the order is ready.",
  pay_on_delivery_instructions: "Pay when your order arrives. The store will confirm the accepted payment options before delivery.",

  homepage_new_in_limit: "8",
  homepage_trending_limit: "8",
  homepage_hot_deals_limit: "8",
  homepage_influencer_limit: "8",
  storefront_hero_enabled: "true",
  ai_product_visualization_enabled: "false",

  social_instagram_url: "",
  social_tiktok_url: "",
  social_facebook_url: "",
  social_snapchat_url: "",
  social_pinterest_url: "",
  social_gallery_enabled: "false",
  social_gallery_source: "instagram",
  social_gallery_account_label: "",
  social_gallery_instagram_user_id: "",
  social_gallery_pinterest_board_id: "",

  marketing_whatsapp_enabled: "false",
  marketing_whatsapp_copy:
    "Join our WhatsApp alert list for new drops and flash-sale announcements. You can opt out at any time.",
} as const;

export type PublicSettingKey = keyof typeof PUBLIC_SETTING_DEFAULTS;
export type PublicSettings = Record<PublicSettingKey, string>;

export const PUBLIC_SETTING_KEYS = Object.keys(
  PUBLIC_SETTING_DEFAULTS
) as PublicSettingKey[];

export function mergePublicSettings(
  values?: Partial<Record<PublicSettingKey, string>> | null
): PublicSettings {
  const merged = { ...PUBLIC_SETTING_DEFAULTS, ...(values ?? {}) };
  const returnWindow = Number(merged.returns_window_days);
  merged.returns_window_days = String(
    Number.isFinite(returnWindow) ? Math.max(14, Math.floor(returnWindow)) : 14
  );
  merged.header_logo_scale = String(
    Math.round(settingNumber(merged.header_logo_scale, 115, { min: 80, max: 140 }))
  );
  return merged;
}

export function settingBoolean(value: string | undefined, fallback = false): boolean {
  if (value == null || value === "") return fallback;
  return value === "true" || value === "1";
}

export function settingNumber(
  value: string | undefined,
  fallback: number,
  options: { min?: number; max?: number } = {}
): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(options.max ?? Number.POSITIVE_INFINITY, Math.max(options.min ?? Number.NEGATIVE_INFINITY, parsed));
}

export function headerLogoScale(value: string | undefined): number {
  return settingNumber(value, 115, { min: 80, max: 140 }) / 100;
}

export function normalizeWhatsAppNumber(value: string | undefined): string {
  return (value ?? "").replace(/\D/g, "");
}
