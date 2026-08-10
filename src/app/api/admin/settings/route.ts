import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { mergePublicSettings, PUBLIC_SETTING_KEYS } from "@/lib/publicSettings";
import { getPaystackSystemStatus } from "@/lib/paymentMethods.server";
import { z } from "zod";

const ALLOWED_KEYS = new Set<string>([...PUBLIC_SETTING_KEYS, "og_image_url"]);
const BOOLEAN_KEYS = new Set([
  "marketing_whatsapp_enabled",
  "support_widget_enabled",
  "support_whatsapp_enabled",
  "support_tawk_enabled",
  "footer_show_payment_badges",
  "footer_show_social",
  "payment_pod_enabled",
  "payment_online_enabled",
]);
const MONEY_KEYS = new Set(["delivery_standard", "delivery_express", "delivery_pickup", "free_delivery_threshold"]);
const LIMIT_KEYS = new Set(["homepage_new_in_limit", "homepage_trending_limit", "homepage_hot_deals_limit", "homepage_influencer_limit", "returns_window_days"]);
const URL_KEYS = new Set([
  "og_image_url", "favicon_url", "logo_url", "logo_dark_url",
  "social_instagram_url", "social_tiktok_url", "social_facebook_url",
  "social_snapchat_url", "social_pinterest_url",
]);

const updateSchema = z.record(
  z.string().max(80),
  z.union([z.string().max(2000), z.number(), z.boolean()])
);

function validateSetting(key: string, raw: string): string | null {
  const value = raw.trim();
  if (BOOLEAN_KEYS.has(key) && !["true", "false"].includes(value)) return `${key} must be true or false.`;
  if (MONEY_KEYS.has(key)) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1_000_000) return `${key} must be a non-negative amount.`;
  }
  if (LIMIT_KEYS.has(key)) {
    const parsed = Number(value);
    const max = key === "returns_window_days" ? 90 : 20;
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > max) return `${key} must be a whole number from 1 to ${max}.`;
  }
  if (URL_KEYS.has(key) && value && !value.startsWith("/")) {
    try {
      const url = new URL(value);
      if (!new Set(["https:", "http:"]).has(url.protocol)) return `${key} must be an http(s) URL or site-relative path.`;
    } catch {
      return `${key} must be a valid URL or site-relative path.`;
    }
  }
  if (key === "contact_email" && value && !z.string().email().safeParse(value).success) return "Contact email is invalid.";
  if (key === "contact_whatsapp" && value && !/^\d{10,15}$/.test(value.replace(/\D/g, ""))) return "WhatsApp number must include country code and contain 10–15 digits.";
  if (key === "legal_last_updated" && value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "Legal review date must use YYYY-MM-DD.";
  if (key === "google_analytics_id" && value && !/^G-[A-Z0-9]+$/i.test(value)) return "Google Analytics ID should look like G-XXXXXXXXXX.";
  return null;
}

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const settings = await prisma.siteSetting.findMany();
  return NextResponse.json({
    settings: Object.fromEntries(settings.map((setting) => [setting.key, setting.value])),
    paymentSystem: getPaystackSystemStatus(),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid settings payload" }, { status: 400 });

  const entries = Object.entries(parsed.data).map(([key, value]) => {
    let normalized = String(value).trim();
    if (key === "contact_whatsapp") normalized = normalized.replace(/\D/g, "");
    return [key, normalized] as const;
  });
  const unsupported = entries.find(([key]) => !ALLOWED_KEYS.has(key));
  if (unsupported) return NextResponse.json({ error: `Unsupported setting: ${unsupported[0]}` }, { status: 400 });

  for (const [key, value] of entries) {
    const error = validateSetting(key, value);
    if (error) return NextResponse.json({ error }, { status: 400 });
  }


  const currentRows = await prisma.siteSetting.findMany({
    where: { key: { in: PUBLIC_SETTING_KEYS } },
  });
  const finalSettings = mergePublicSettings({
    ...Object.fromEntries(currentRows.map((setting) => [setting.key, setting.value])),
    ...Object.fromEntries(entries),
  });

  if (finalSettings.payment_pod_enabled !== "true" && finalSettings.payment_online_enabled !== "true") {
    return NextResponse.json(
      { error: "At least one payment method must remain enabled." },
      { status: 409 }
    );
  }

  if (finalSettings.marketing_whatsapp_enabled === "true") {
    const required = [
      "WHATSAPP_ACCESS_TOKEN",
      "WHATSAPP_PHONE_NUMBER_ID",
      "WHATSAPP_OPT_IN_TEMPLATE_NAME",
      "WHATSAPP_DROP_TEMPLATE_NAME",
    ];
    const missing = required.filter((name) => !process.env[name]?.trim());
    if (missing.length) {
      return NextResponse.json(
        { error: `Configure ${missing.join(", ")} in Vercel before enabling WhatsApp marketing.` },
        { status: 409 }
      );
    }
  }

  if (finalSettings.support_tawk_enabled === "true" &&
      (!process.env.NEXT_PUBLIC_TAWK_PROPERTY_ID?.trim() || !process.env.NEXT_PUBLIC_TAWK_WIDGET_ID?.trim())) {
    return NextResponse.json(
      { error: "Configure NEXT_PUBLIC_TAWK_PROPERTY_ID and NEXT_PUBLIC_TAWK_WIDGET_ID in Vercel before enabling Tawk.to." },
      { status: 409 }
    );
  }

  await prisma.$transaction(
    entries.map(([key, value]) =>
      prisma.siteSetting.upsert({ where: { key }, update: { value }, create: { key, value } })
    )
  );

  for (const path of ["/", "/contact", "/shipping", "/returns", "/privacy", "/terms", "/sitemap.xml", "/robots.txt"]) {
    revalidatePath(path);
  }
  return NextResponse.json({ ok: true });
}
