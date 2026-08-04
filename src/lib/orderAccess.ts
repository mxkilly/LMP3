import { createHmac, timingSafeEqual } from "crypto";

function orderAccessSecret(): string {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret || secret === "your-secret-key-here") {
    throw new Error("AUTH_SECRET must be configured before order access links can be used");
  }
  return secret;
}

export function createOrderAccessToken(orderNumber: string): string {
  return createHmac("sha256", orderAccessSecret())
    .update(`lampsi-order:${orderNumber}`)
    .digest("base64url");
}

export function verifyOrderAccessToken(orderNumber: string, token: string | null | undefined): boolean {
  if (!token || token.length > 128) return false;

  try {
    const expected = Buffer.from(createOrderAccessToken(orderNumber));
    const received = Buffer.from(token);
    return expected.length === received.length && timingSafeEqual(expected, received);
  } catch {
    return false;
  }
}
