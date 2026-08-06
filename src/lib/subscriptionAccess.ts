import { createHmac, timingSafeEqual } from "crypto";

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET is required");
  return value;
}

export function createStockUnsubscribeToken(input: {
  email: string;
  productId: string;
  variantId?: string | null;
}): string {
  const payload = Buffer.from(
    JSON.stringify({
      email: input.email.toLowerCase(),
      productId: input.productId,
      variantId: input.variantId ?? null,
    })
  ).toString("base64url");
  const signature = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyStockUnsubscribeToken(token: string): {
  email: string;
  productId: string;
  variantId: string | null;
} | null {
  try {
    const [payload, signature] = token.split(".");
    if (!payload || !signature) return null;
    const expected = Buffer.from(createHmac("sha256", secret()).update(payload).digest("base64url"));
    const received = Buffer.from(signature);
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!parsed.email || !parsed.productId) return null;
    return {
      email: String(parsed.email).toLowerCase(),
      productId: String(parsed.productId),
      variantId: parsed.variantId ? String(parsed.variantId) : null,
    };
  } catch {
    return null;
  }
}
