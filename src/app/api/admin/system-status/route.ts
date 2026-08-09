import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";

function all(...names: string[]): boolean {
  return names.every((name) => Boolean(process.env[name]?.trim()));
}

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const services = [
    {
      id: "database",
      name: "PostgreSQL database",
      configured: all("DATABASE_URL"),
      required: true,
      variables: ["DATABASE_URL"],
      purpose: "Orders, products, accounts, settings and migrations",
    },
    {
      id: "auth",
      name: "Authentication secret",
      configured: all("AUTH_SECRET"),
      required: true,
      variables: ["AUTH_SECRET"],
      purpose: "Secure customer and administrator sessions",
    },
    {
      id: "blob",
      name: "Vercel Blob",
      configured: all("BLOB_READ_WRITE_TOKEN"),
      required: false,
      variables: ["BLOB_READ_WRITE_TOKEN"],
      purpose: "Persistent product, banner, logo and social-preview image uploads",
    },
    {
      id: "email",
      name: "Resend email",
      configured: all("RESEND_API_KEY", "FROM_EMAIL"),
      required: false,
      variables: ["RESEND_API_KEY", "FROM_EMAIL", "ADMIN_EMAIL"],
      purpose: "Order confirmations, password resets, admin alerts and stock notices",
    },
    {
      id: "redis",
      name: "Upstash Redis",
      configured: all("UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"),
      required: false,
      variables: ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"],
      purpose: "Shared production rate limits across server instances",
    },
    {
      id: "whatsapp",
      name: "WhatsApp Cloud API",
      configured: all("WHATSAPP_ACCESS_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_OPT_IN_TEMPLATE_NAME", "WHATSAPP_ORDER_STATUS_TEMPLATE_NAME", "WHATSAPP_DROP_TEMPLATE_NAME"),
      required: false,
      variables: [
        "WHATSAPP_ACCESS_TOKEN",
        "WHATSAPP_PHONE_NUMBER_ID",
        "WHATSAPP_GRAPH_API_VERSION",
        "WHATSAPP_TEMPLATE_LANGUAGE",
        "WHATSAPP_OPT_IN_TEMPLATE_NAME",
        "WHATSAPP_ORDER_STATUS_TEMPLATE_NAME",
        "WHATSAPP_DROP_TEMPLATE_NAME",
      ],
      purpose: "Approved-template drop alerts and order-status messages",
    },
    {
      id: "tawk",
      name: "Tawk.to chat",
      configured: all("NEXT_PUBLIC_TAWK_PROPERTY_ID", "NEXT_PUBLIC_TAWK_WIDGET_ID"),
      required: false,
      variables: ["NEXT_PUBLIC_TAWK_PROPERTY_ID", "NEXT_PUBLIC_TAWK_WIDGET_ID"],
      purpose: "Live customer support chat",
    },
    {
      id: "remove-bg",
      name: "remove.bg",
      configured: all("REMOVE_BG_API_KEY"),
      required: false,
      variables: ["REMOVE_BG_API_KEY", "NEXT_PUBLIC_REMOVE_BG_ENABLED"],
      purpose: "Optional administrator background removal for product images",
    },
    {
      id: "paystack",
      name: "Paystack",
      configured: process.env.NEXT_PUBLIC_PAYSTACK_ENABLED === "true" && all("PAYSTACK_SECRET_KEY", "PAYSTACK_ENVIRONMENT", "CRON_SECRET"),
      required: false,
      intentionallyDisabled: process.env.NEXT_PUBLIC_PAYSTACK_ENABLED !== "true",
      variables: ["NEXT_PUBLIC_PAYSTACK_ENABLED", "PAYSTACK_SECRET_KEY", "PAYSTACK_ENVIRONMENT", "PAYSTACK_RESERVATION_TTL_MINUTES", "CRON_SECRET"],
      purpose: "Hosted online Card and Ghana Mobile Money payments",
    },
  ];

  return NextResponse.json({ services });
}
