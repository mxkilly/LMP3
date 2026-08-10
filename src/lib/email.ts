import { createOrderAccessToken } from "@/lib/orderAccess";
import { escapeHtml } from "@/lib/html";
import { getPublicSettings } from "@/lib/siteSettings.server";
import { getSiteUrl } from "@/lib/siteUrl";
import { customerPaymentMethodLabel } from "@/lib/paymentDisplay";

interface SendEmailOptions { to: string | string[]; subject: string; html: string; }

async function sendEmail(options: SendEmailOptions): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.FROM_EMAIL;
  if (!apiKey || !from) {
    console.warn("[email] RESEND_API_KEY or FROM_EMAIL is not configured; skipped:", options.subject);
    return false;
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: Array.isArray(options.to) ? options.to : [options.to], subject: options.subject.replace(/[\r\n]+/g, " "), html: options.html }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) { console.error("[email] Resend error:", await response.text()); return false; }
    return true;
  } catch (error) { console.error("[email] Send failed:", error); return false; }
}

async function brand() {
  const settings = await getPublicSettings();
  return { name: settings.site_name, tagline: settings.site_tagline, siteUrl: getSiteUrl() };
}

function money(value: number | string): string {
  const numeric = Number(value);
  return `GH₵${(Number.isFinite(numeric) ? numeric : 0).toFixed(2)}`;
}

export async function sendOrderConfirmation(order: {
  orderNumber: string; name: string; email: string; total: number | string;
  items: { name: string; quantity: number; price: number | string; size?: string | null }[];
  deliveryMethod: string; paymentMethod: string;
}) {
  if (!order.email) return false;
  const store = await brand();
  const accessToken = createOrderAccessToken(order.orderNumber);
  const trackingUrl = `${store.siteUrl}/track/${encodeURIComponent(order.orderNumber)}?access=${encodeURIComponent(accessToken)}`;
  const itemRows = order.items.map((item) => `<tr><td style="padding:8px 12px;border-bottom:1px solid #eee">${escapeHtml(item.name)}${item.size ? ` (${escapeHtml(item.size)})` : ""}</td><td style="padding:8px 12px;border-bottom:1px solid #eee;text-align:center">${item.quantity}</td><td style="padding:8px 12px;border-bottom:1px solid #eee;text-align:right">${money(Number(item.price) * item.quantity)}</td></tr>`).join("");
  const html = `<div style="font-family:system-ui,sans-serif;color:#111;max-width:560px;margin:auto;padding:32px 16px"><h1>${escapeHtml(store.name)}</h1><p style="color:#777">${escapeHtml(store.tagline)}</p><h2>Order received</h2><p>Hi ${escapeHtml(order.name)}, order <strong>${escapeHtml(order.orderNumber)}</strong> has been received.</p><table style="width:100%;border-collapse:collapse"><tbody>${itemRows}</tbody></table><p style="text-align:right;font-size:18px;font-weight:800">Total: ${money(order.total)}</p><p><strong>Payment:</strong> ${escapeHtml(customerPaymentMethodLabel(order.paymentMethod))}<br><strong>Delivery:</strong> ${escapeHtml(order.deliveryMethod)}</p><p><a href="${escapeHtml(trackingUrl)}">View secure order tracking</a></p></div>`;
  return sendEmail({ to: order.email, subject: `Order received — ${order.orderNumber} | ${store.name}`, html });
}

export async function sendAdminOrderAlert(order: { orderNumber: string; name: string; email: string; phone: string; city: string; total: number | string; paymentMethod: string; }) {
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail) return false;
  const store = await brand();
  const html = `<div style="font-family:system-ui,sans-serif;padding:24px"><h2>New order: ${escapeHtml(order.orderNumber)}</h2><ul><li>Customer: ${escapeHtml(order.name)}</li><li>Email: ${escapeHtml(order.email)}</li><li>Phone: ${escapeHtml(order.phone)}</li><li>City: ${escapeHtml(order.city)}</li><li>Total: ${money(order.total)}</li><li>Payment: ${escapeHtml(order.paymentMethod.replace(/-/g, " "))}</li></ul><p><a href="${escapeHtml(`${store.siteUrl}/admin/orders`)}">Open admin orders</a></p></div>`;
  return sendEmail({ to: adminEmail, subject: `New order ${order.orderNumber} — ${money(order.total)}`, html });
}

export async function sendBackInStockEmail(options: { to: string; productName: string; productUrl: string; size?: string | null; unsubscribeUrl?: string; }) {
  const store = await brand();
  const html = `<div style="font-family:system-ui,sans-serif;color:#111;padding:32px;max-width:520px"><h1>${escapeHtml(store.name)}</h1><h2>Back in stock</h2><p><strong>${escapeHtml(options.productName)}</strong>${options.size ? ` (Size: ${escapeHtml(options.size)})` : ""} is available again.</p><a href="${escapeHtml(options.productUrl)}" style="display:inline-block;background:#111;color:#fff;padding:12px 28px;text-decoration:none">Shop now</a><p style="font-size:12px;color:#777">You requested this alert.${options.unsubscribeUrl ? ` <a href="${escapeHtml(options.unsubscribeUrl)}">Unsubscribe</a>.` : ""}</p></div>`;
  return sendEmail({ to: options.to, subject: `Back in stock: ${options.productName.replace(/[\r\n]+/g, " ")} | ${store.name}`, html });
}

export async function sendOrderStatusUpdate(order: { orderNumber: string; name: string; email: string; status: string; paymentStatus: string; trackingNumber?: string | null; }) {
  if (!order.email) return false;
  const store = await brand();
  const accessToken = createOrderAccessToken(order.orderNumber);
  const trackingUrl = `${store.siteUrl}/track/${encodeURIComponent(order.orderNumber)}?access=${encodeURIComponent(accessToken)}`;
  const statusLabel = order.status.replace(/_/g, " ");
  const html = `<div style="font-family:system-ui,sans-serif;color:#111;padding:32px;max-width:560px"><h1>${escapeHtml(store.name)}</h1><h2>Order update: ${escapeHtml(statusLabel)}</h2><p>Hi ${escapeHtml(order.name)}, order <strong>${escapeHtml(order.orderNumber)}</strong> is now <strong>${escapeHtml(statusLabel)}</strong>.</p>${order.trackingNumber ? `<p>Tracking number: <strong>${escapeHtml(order.trackingNumber)}</strong></p>` : ""}<p><a href="${escapeHtml(trackingUrl)}">View secure order tracking</a></p><p style="font-size:12px;color:#777">Payment status: ${escapeHtml(order.paymentStatus)}</p></div>`;
  return sendEmail({ to: order.email, subject: `Order ${order.orderNumber}: ${statusLabel}`, html });
}

export async function sendOrderRequestAcknowledgement(input: { email: string; name: string; orderNumber: string; type: string; }) {
  if (!input.email) return false;
  const store = await brand();
  const typeLabel = input.type === "RETURN" ? "return" : "cancellation";
  return sendEmail({ to: input.email, subject: `${typeLabel[0].toUpperCase()}${typeLabel.slice(1)} request received — ${input.orderNumber}`, html: `<div style="font-family:system-ui,sans-serif;padding:32px;color:#111"><h1>${escapeHtml(store.name)}</h1><p>Hi ${escapeHtml(input.name)}, we received your ${typeLabel} request for order <strong>${escapeHtml(input.orderNumber)}</strong>.</p><p>Our team will review it and contact you using the details on your order.</p></div>` });
}

export async function sendOrderRequestDecision(input: {
  email: string;
  name: string;
  orderNumber: string;
  type: "CANCELLATION" | "RETURN";
  status: "APPROVED" | "REJECTED" | "COMPLETED";
  adminNotes?: string | null;
}) {
  if (!input.email) return false;
  const store = await brand();
  const requestLabel = input.type === "RETURN" ? "return" : "cancellation";
  const decisionLabel = input.status === "APPROVED" ? "approved" : input.status === "COMPLETED" ? "completed" : "not approved";
  const trackingUrl = `${store.siteUrl}/account/orders/${encodeURIComponent(input.orderNumber)}`;
  const notes = input.adminNotes?.trim()
    ? `<p><strong>Message from our team:</strong><br>${escapeHtml(input.adminNotes).replace(/\n/g, "<br>")}</p>`
    : "";
  const nextStep = input.type === "RETURN" && input.status === "APPROVED"
    ? "Our team will contact you with return instructions. Items are inspected before any refund or exchange is completed."
    : input.type === "RETURN" && input.status === "COMPLETED"
      ? "The store has marked the return workflow complete. Review the team message above for the recorded resolution."
    : input.type === "CANCELLATION" && input.status === "APPROVED"
      ? "The order has been cancelled and reserved stock has been returned to inventory."
      : "Contact support if you need more information about this decision.";
  const html = `<div style="font-family:system-ui,sans-serif;color:#111;padding:32px;max-width:560px"><h1>${escapeHtml(store.name)}</h1><h2>Your ${requestLabel} request was ${decisionLabel}</h2><p>Hi ${escapeHtml(input.name)}, we reviewed your ${requestLabel} request for order <strong>${escapeHtml(input.orderNumber)}</strong>.</p>${notes}<p>${escapeHtml(nextStep)}</p><p><a href="${escapeHtml(trackingUrl)}">View your order</a></p></div>`;
  return sendEmail({
    to: input.email,
    subject: `${requestLabel[0].toUpperCase()}${requestLabel.slice(1)} request ${decisionLabel} — ${input.orderNumber}`,
    html,
  });
}

export async function sendPasswordResetEmail(input: { email: string; name: string; resetUrl: string; }) {
  const store = await brand();
  return sendEmail({ to: input.email, subject: `Reset your ${store.name} password`, html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;padding:24px"><h1>${escapeHtml(store.name)}</h1><h2>Reset your password</h2><p>Hi ${escapeHtml(input.name)},</p><p>Use the link below to set a new password. It expires in one hour.</p><p><a href="${escapeHtml(input.resetUrl)}" style="display:inline-block;padding:14px 28px;background:#111;color:#fff;text-decoration:none">Reset password</a></p><p style="font-size:12px;color:#777">Ignore this email if you did not request a password reset.</p></div>` });
}
