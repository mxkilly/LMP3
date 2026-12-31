import { z } from "zod";
import {
  mergePublicSettings,
  PUBLIC_SETTING_KEYS,
  type PublicSettings,
} from "@/lib/publicSettings";
import { getSocialGallerySource, isAllowedGalleryPermalink } from "@/lib/socialGallery";
import { authorizeAdminSettingsWrite } from "@/lib/adminSettingsAccess";
import { regionalEstimates } from "@/lib/deliveryRegions";

const LEGAL_CONTACT_SETTING_KEYS = new Set<string>([
  "contact_email",
  "privacy_contact_email",
  "contact_phone",
  "contact_whatsapp",
  "contact_address",
  "returns_address",
  "legal_business_name",
  "legal_registration_details",
]);
const ALLOWED_KEYS = new Set<string>(PUBLIC_SETTING_KEYS.filter((key) => !LEGAL_CONTACT_SETTING_KEYS.has(key)));
const BOOLEAN_KEYS = new Set([
  "marketing_whatsapp_enabled",
  "support_widget_enabled",
  "support_whatsapp_enabled",
  "support_tawk_enabled",
  "footer_show_payment_badges",
  "footer_show_social",
  "social_gallery_enabled",
  "storefront_hero_enabled",
  "ai_product_visualization_enabled",
]);
const MONEY_KEYS = new Set([
  "delivery_standard",
  "delivery_express",
  "delivery_pickup",
  "free_delivery_threshold",
]);
const LIMIT_KEYS = new Set([
  "homepage_new_in_limit",
  "homepage_trending_limit",
  "homepage_hot_deals_limit",
  "homepage_influencer_limit",
  "returns_window_days",
]);
const URL_KEYS = new Set([
  "og_image_url",
  "favicon_url",
  "logo_url",
  "logo_dark_url",
  "social_instagram_url",
  "social_tiktok_url",
  "social_facebook_url",
  "social_snapchat_url",
  "social_pinterest_url",
]);

const updateSchema = z.record(
  z.string().max(80),
  z.union([z.string().max(2000), z.number(), z.boolean()])
);

export type SettingsFieldErrors = Record<string, string>;

export type AdminSettingsWriteResult =
  | {
      ok: true;
      status: 200;
      entries: ReadonlyArray<readonly [string, string]>;
      finalSettings: PublicSettings;
    }
  | {
      ok: false;
      status: 400 | 401 | 409;
      error: string;
      fieldErrors?: SettingsFieldErrors;
    };

function validationError(message: string, fieldErrors: SettingsFieldErrors): AdminSettingsWriteResult {
  return {
    ok: false,
    status: 400,
    error: message,
    fieldErrors,
  };
}

function validateHttpUrlOrPath(key: string, value: string): string | null {
  if (!URL_KEYS.has(key) || !value || value.startsWith("/")) return null;
  try {
    const url = new URL(value);
    if (!new Set(["https:", "http:"]).has(url.protocol)) {
      return "Use an http(s) URL or a site-relative path.";
    }
  } catch {
    return "Enter a valid URL or site-relative path.";
  }
  return null;
}

function validateSetting(key: string, raw: string): string | null {
  const value = raw.trim();
  if (key === "delivery_regional_estimates" && !regionalEstimates(value)) {
    return "Enter up to 80 characters for each supported delivery region.";
  }
  if (BOOLEAN_KEYS.has(key) && !["true", "false"].includes(value)) {
    return "Choose enabled or disabled.";
  }
  if (MONEY_KEYS.has(key)) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1_000_000) {
      return "Enter a non-negative amount up to 1,000,000.";
    }
  }
  if (LIMIT_KEYS.has(key)) {
    const parsed = Number(value);
    const min = key === "returns_window_days" ? 14 : 1;
    const max = key === "returns_window_days" ? 90 : 20;
    if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
      return `Enter a whole number from ${min} to ${max}.`;
    }
  }
  if (key === "header_logo_scale") {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 80 || parsed > 140) {
      return "Enter a whole number from 80 to 140.";
    }
  }
  const urlError = validateHttpUrlOrPath(key, value);
  if (urlError) return urlError;
  if ((key === "contact_email" || key === "privacy_contact_email") && value && !z.string().email().safeParse(value).success) {
    return "Enter a valid contact email address.";
  }
  if (key === "contact_whatsapp" && value && !/^\d{10,15}$/.test(value.replace(/\D/g, ""))) {
    return "Include the country code and 10–15 digits.";
  }
  if (key === "legal_last_updated" && value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return "Use the YYYY-MM-DD format.";
  }
  if (key === "google_analytics_id" && value && !/^G-[A-Z0-9]+$/i.test(value)) {
    return "Use a Google Analytics ID such as G-XXXXXXXXXX.";
  }
  if (key === "social_gallery_source" && !["instagram", "pinterest"].includes(value)) {
    return "Choose Instagram or Pinterest.";
  }
  if (key === "social_gallery_pinterest_board_id" && value && !/^\d+$/.test(value)) {
    return "Enter the numeric Pinterest board ID.";
  }
  if (key === "social_gallery_instagram_user_id" && value && !/^\d+$/.test(value)) {
    return "Enter the numeric Instagram professional account ID.";
  }
  return null;
}

function schemaErrors(error: z.ZodError): SettingsFieldErrors {
  const fieldErrors: SettingsFieldErrors = {};
  for (const issue of error.issues) {
    const key = typeof issue.path[0] === "string" ? issue.path[0] : "_form";
    fieldErrors[key] = issue.code === "too_big"
      ? "This value is too long."
      : "Enter a supported setting value.";
  }
  return fieldErrors;
}

export function prepareAdminSettingsWrite(input: {
  adminId: string | null | undefined;
  payload: unknown;
  currentSettings?: Partial<PublicSettings> | null;
  environment?: Record<string, string | undefined>;
}): AdminSettingsWriteResult {
  const access = authorizeAdminSettingsWrite(input.adminId);
  if (!access.ok) return access;

  const parsed = updateSchema.safeParse(input.payload);
  if (!parsed.success) {
    return validationError("Please correct the highlighted settings.", schemaErrors(parsed.error));
  }

  const entries = Object.entries(parsed.data).map(([key, value]) => {
    let normalized = String(value).trim();
    if (key === "contact_whatsapp") normalized = normalized.replace(/\D/g, "");
    return [key, normalized] as const;
  });
  const fieldErrors: SettingsFieldErrors = {};

  for (const [key, value] of entries) {
    if (!ALLOWED_KEYS.has(key)) {
      fieldErrors[key] = "This setting is not supported.";
      continue;
    }
    const error = validateSetting(key, value);
    if (error) fieldErrors[key] = error;
  }
  if (Object.keys(fieldErrors).length) {
    return validationError("Please correct the highlighted settings.", fieldErrors);
  }

  const finalSettings = mergePublicSettings({
    ...(input.currentSettings ?? {}),
    ...Object.fromEntries(entries),
  });
  const environment = input.environment ?? process.env;

  if (finalSettings.social_gallery_enabled === "true") {
    const source = getSocialGallerySource(finalSettings.social_gallery_source);
    const profileKey = source === "pinterest" ? "social_pinterest_url" : "social_instagram_url";
    if (!finalSettings[profileKey].trim()) {
      return {
        ok: false,
        status: 409,
        error: "Add the selected provider profile URL before enabling the social gallery.",
        fieldErrors: { [profileKey]: "Add the public profile URL for the selected gallery provider." },
      };
    }
    if (!isAllowedGalleryPermalink(source, finalSettings[profileKey])) {
      return {
        ok: false,
        status: 409,
        error: `Use an official ${source === "pinterest" ? "Pinterest" : "Instagram"} profile URL for the social gallery.`,
        fieldErrors: { [profileKey]: `Enter a valid ${source === "pinterest" ? "pinterest.com" : "instagram.com"} profile URL.` },
      };
    }
    if (source === "instagram" && !finalSettings.social_gallery_instagram_user_id.trim()) {
      return {
        ok: false,
        status: 409,
        error: "Add the Instagram professional account ID before enabling the social gallery.",
        fieldErrors: { social_gallery_instagram_user_id: "Enter the numeric Instagram professional account ID." },
      };
    }
    if (source === "pinterest" && !finalSettings.social_gallery_pinterest_board_id.trim()) {
      return {
        ok: false,
        status: 409,
        error: "Add a Pinterest board ID before enabling the social gallery.",
        fieldErrors: { social_gallery_pinterest_board_id: "Enter the board ID to display." },
      };
    }
  }

  if (finalSettings.marketing_whatsapp_enabled === "true") {
    const required = [
      "WHATSAPP_ACCESS_TOKEN",
      "WHATSAPP_PHONE_NUMBER_ID",
      "WHATSAPP_OPT_IN_TEMPLATE_NAME",
      "WHATSAPP_DROP_TEMPLATE_NAME",
    ];
    const missing = required.filter((name) => !environment[name]?.trim());
    if (missing.length) {
      return {
        ok: false,
        status: 409,
        error: `Configure ${missing.join(", ")} in Vercel before enabling WhatsApp marketing.`,
        fieldErrors: { marketing_whatsapp_enabled: "Provider credentials are not configured yet." },
      };
    }
  }

  if (
    finalSettings.support_tawk_enabled === "true" &&
    (!environment.NEXT_PUBLIC_TAWK_PROPERTY_ID?.trim() || !environment.NEXT_PUBLIC_TAWK_WIDGET_ID?.trim())
  ) {
    return {
      ok: false,
      status: 409,
      error: "Configure NEXT_PUBLIC_TAWK_PROPERTY_ID and NEXT_PUBLIC_TAWK_WIDGET_ID in Vercel before enabling Tawk.to.",
      fieldErrors: { support_tawk_enabled: "Tawk.to identifiers are not configured yet." },
    };
  }

  if (
    finalSettings.ai_product_visualization_enabled === "true" &&
    (!environment.OPENAI_API_KEY?.trim() || !environment.BLOB_READ_WRITE_TOKEN?.trim())
  ) {
    return {
      ok: false,
      status: 409,
      error: "Configure OPENAI_API_KEY and BLOB_READ_WRITE_TOKEN in Vercel before enabling AI product visualization.",
      fieldErrors: { ai_product_visualization_enabled: "OpenAI and persistent image storage are not configured yet." },
    };
  }

  return { ok: true, status: 200, entries, finalSettings };
}
