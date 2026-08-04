import { createOrderAccessToken } from "@/lib/orderAccess";
import { escapeHtml } from "@/lib/html";

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const FROM_EMAIL = process.env.FROM_EMAIL || "LAMPSI <noreply@lampsi.com>";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@lampsi.com";

interface SendEmailOptions {
  to: string | string[];
  subject: string;
  html: string;
}

async function sendEmail(opts: SendEmailOptions): Promise<boolean> {
  if (!RESEND_API_KEY) {
    console.log("[email] No RESEND_API_KEY — skipping send to:", opts.to, "| Subject:", opts.subject);
    return false;
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: Array.isArray(opts.to) ? opts.to : [opts.to],
        subject: opts.subject,
        html: opts.html,
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      console.error("[email] Resend error:", err);
      return false;
    }
    return true;
  } catch (e) {
    console.error("[email] Send failed:", e);
    return false;
  }
}

export async function sendOrderConfirmation(order: {
  orderNumber: string;
  name: string;
  email: string;
  total: number;
  items: { name: string; quantity: number; price: number; size?: string | null }[];
  deliveryMethod: string;
  paymentMethod: string;
}) {
  const itemRows = order.items
    .map(
      (i) =>
        `<tr>
          <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0">${escapeHtml(i.name)}${i.size ? ` (${escapeHtml(i.size)})` : ""}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;text-align:center">${i.quantity}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;text-align:right">GH₵${(i.price * i.quantity).toFixed(2)}</td>
        </tr>`
    )
    .join("");

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://lampsi.com").replace(/\/$/, "");
  const accessToken = createOrderAccessToken(order.orderNumber);
  const trackingUrl = `${siteUrl}/track/${encodeURIComponent(order.orderNumber)}?access=${encodeURIComponent(accessToken)}`;

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family:system-ui,sans-serif;color:#111;background:#fff;margin:0;padding:0">
  <div style="max-width:560px;margin:0 auto;padding:32px 16px">
    <h1 style="font-size:24px;font-weight:900;letter-spacing:-0.5px;margin-bottom:4px">LAMPSI</h1>
    <p style="color:#888;font-size:13px;margin-bottom:28px">Ghana's Hottest Fashion Drop</p>

    <h2 style="font-size:18px;font-weight:700;margin-bottom:4px">Order Received</h2>
    <p style="color:#555;margin-bottom:24px">Hi ${escapeHtml(order.name)}, your order <strong>${escapeHtml(order.orderNumber)}</strong> has been received. We'll process it shortly.</p>

    <table style="width:100%;border-collapse:collapse;margin-bottom:20px">
      <thead>
        <tr style="background:#f9f9f9">
          <th style="padding:8px 12px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#888">Item</th>
          <th style="padding:8px 12px;text-align:center;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#888">Qty</th>
          <th style="padding:8px 12px;text-align:right;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#888">Price</th>
        </tr>
      </thead>
      <tbody>${itemRows}</tbody>
    </table>

    <div style="text-align:right;margin-bottom:24px">
      <p style="font-size:18px;font-weight:900;margin:0">Total: GH₵${order.total.toFixed(2)}</p>
    </div>

    <div style="background:#f9f9f9;padding:16px;margin-bottom:24px">
      <p style="margin:0 0 4px;font-size:13px"><strong>Payment:</strong> ${escapeHtml(order.paymentMethod.replace(/-/g, " "))}</p>
      <p style="margin:0;font-size:13px"><strong>Delivery:</strong> ${escapeHtml(order.deliveryMethod)}</p>
    </div>

    <p style="font-size:13px;color:#888">
      Track your order at <a href="${trackingUrl}" style="color:#000;font-weight:700">${trackingUrl}</a>
    </p>

    <hr style="border:none;border-top:1px solid #eee;margin:24px 0" />
    <p style="font-size:11px;color:#aaa">LAMPSI &mdash; Ghana Fashion &mdash; Fast Delivery Nationwide</p>
  </div>
</body>
</html>`;

  return sendEmail({ to: order.email, subject: `Order Received — ${order.orderNumber} | LAMPSI`, html });
}

export async function sendAdminOrderAlert(order: {
  orderNumber: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  total: number;
  paymentMethod: string;
}) {
  const html = `
<div style="font-family:system-ui,sans-serif;color:#111;padding:24px">
  <h2>New Order: ${escapeHtml(order.orderNumber)}</h2>
  <ul>
    <li><strong>Customer:</strong> ${escapeHtml(order.name)}</li>
    <li><strong>Email:</strong> ${escapeHtml(order.email)}</li>
    <li><strong>Phone:</strong> ${escapeHtml(order.phone)}</li>
    <li><strong>City:</strong> ${escapeHtml(order.city)}</li>
    <li><strong>Total:</strong> GH₵${order.total.toFixed(2)}</li>
    <li><strong>Payment:</strong> ${escapeHtml(order.paymentMethod.replace(/-/g, " "))}</li>
  </ul>
  <p><a href="${process.env.NEXT_PUBLIC_SITE_URL || "https://lampsi.com"}/admin/orders">View in Admin Panel</a></p>
</div>`;

  return sendEmail({ to: ADMIN_EMAIL, subject: `New Order ${order.orderNumber} — GH₵${order.total.toFixed(2)}`, html });
}

export async function sendBackInStockEmail(opts: {
  to: string;
  productName: string;
  productUrl: string;
  size?: string | null;
}) {
  const html = `
<div style="font-family:system-ui,sans-serif;color:#111;padding:32px;max-width:520px">
  <h1 style="font-size:22px;font-weight:900;margin-bottom:4px">LAMPSI</h1>
  <p style="color:#888;font-size:12px;margin-bottom:24px">Ghana's Hottest Fashion Drop</p>
  <h2>Back in Stock!</h2>
  <p><strong>${escapeHtml(opts.productName)}</strong>${opts.size ? ` (Size: ${escapeHtml(opts.size)})` : ""} is back in stock. Grab it before it sells out again!</p>
  <a href="${escapeHtml(opts.productUrl)}" style="display:inline-block;background:#111;color:#fff;padding:12px 28px;font-weight:700;text-decoration:none;margin-top:16px">Shop Now</a>
  <p style="margin-top:24px;font-size:12px;color:#aaa">You subscribed to back-in-stock alerts for this item. To unsubscribe, ignore future emails.</p>
</div>`;

  return sendEmail({ to: opts.to, subject: `Back in Stock: ${opts.productName.replace(/[\r\n]+/g, " ")} | LAMPSI`, html });
}
