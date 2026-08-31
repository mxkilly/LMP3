import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
export { redactAiNotificationText, redactCustomerMessage } from "@/lib/ai/redaction";

export const AI_GUEST_COOKIE = "lampsi_ai_guest";
const AI_GUEST_MAX_AGE = 60 * 60 * 24 * 30;

export type AiPrincipal =
  | { kind: "customer"; userId: string; principalHash: string; previousGuestHash?: string }
  | { kind: "guest"; guestSessionHash: string; principalHash: string; setCookie?: string };

function aiIdentitySecret(): string {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret || secret === "your-secret-key-here") {
    throw new Error("AUTH_SECRET must be configured before the AI Assistant can be used");
  }
  return secret;
}

function signGuestSubject(subject: string): string {
  return createHmac("sha256", aiIdentitySecret()).update(`lampsi-ai-guest:${subject}`).digest("base64url");
}

function safeEqual(left: string, right: string): boolean {
  const expected = Buffer.from(left);
  const received = Buffer.from(right);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

function verifyGuestToken(token: string | undefined): string | null {
  if (!token || token.length > 256) return null;
  const [randomSubject, issuedAtValue, signature, extra] = token.split(".");
  if (extra || !randomSubject || !issuedAtValue || !signature || !/^[A-Za-z0-9_-]{32,100}$/.test(randomSubject) || !/^\d{10,13}$/.test(issuedAtValue)) return null;
  const issuedAt = Number(issuedAtValue);
  const now = Date.now();
  if (!Number.isSafeInteger(issuedAt) || issuedAt > now + 5 * 60 * 1_000 || now - issuedAt > AI_GUEST_MAX_AGE * 1_000) return null;
  const subject = `${randomSubject}.${issuedAtValue}`;
  try {
    return safeEqual(signGuestSubject(subject), signature) ? subject : null;
  } catch {
    return null;
  }
}

function guestHash(subject: string): string {
  return createHmac("sha256", aiIdentitySecret()).update(`lampsi-ai-owner:${subject}`).digest("hex");
}

function customerHash(userId: string): string {
  return createHmac("sha256", aiIdentitySecret()).update(`lampsi-ai-customer:${userId}`).digest("hex");
}

function serializeGuestCookie(token: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${AI_GUEST_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${AI_GUEST_MAX_AGE}; Priority=High${secure}`;
}

export async function resolveAiPrincipal(request: NextRequest): Promise<AiPrincipal> {
  const existingSubject = verifyGuestToken(request.cookies.get(AI_GUEST_COOKIE)?.value);
  const session = await getSession();
  if (session?.userId) {
    return {
      kind: "customer",
      userId: session.userId,
      principalHash: customerHash(session.userId),
      ...(existingSubject ? { previousGuestHash: guestHash(existingSubject) } : {}),
    };
  }

  if (existingSubject) {
    const hash = guestHash(existingSubject);
    return { kind: "guest", guestSessionHash: hash, principalHash: hash };
  }

  const subject = `${randomBytes(32).toString("base64url")}.${Date.now()}`;
  const token = `${subject}.${signGuestSubject(subject)}`;
  const hash = guestHash(subject);
  return { kind: "guest", guestSessionHash: hash, principalHash: hash, setCookie: serializeGuestCookie(token) };
}

export function sanitizeSourcePath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const path = value.trim();
  if (!path.startsWith("/") || path.startsWith("//") || path.length > 300 || /[?#\u0000-\u001F]/.test(path)) return null;
  return path;
}

export function hashClientAddress(value: string): string {
  return createHmac("sha256", aiIdentitySecret()).update(`lampsi-ai-rate:${value}`).digest("hex");
}

export function safeJsonMetadata(value: unknown, maxLength = 8_000): string | null {
  try {
    const json = JSON.stringify(value);
    return json.length <= maxLength ? json : null;
  } catch {
    return null;
  }
}
