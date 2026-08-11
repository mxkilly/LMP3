import { cookies } from "next/headers";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/prisma";

const SESSION_COOKIE = "lampsi_session";
const ADMIN_SESSION_COOKIE = "lampsi_admin_session";

type SessionScope = "customer" | "admin";

function authSecret(): string {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret || secret === "your-secret-key-here") {
    throw new Error("AUTH_SECRET must be configured before authentication can be used");
  }
  return secret;
}

function sign(value: string): string {
  return createHmac("sha256", authSecret()).update(value).digest("base64url");
}

function createToken(userId: string, scope: SessionScope, maxAgeSeconds: number): string {
  const payload = Buffer.from(JSON.stringify({
    sub: userId,
    scope,
    exp: Math.floor(Date.now() / 1000) + maxAgeSeconds,
  })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function verifyToken(token: string, scope: SessionScope): string | null {
  try {
    const [payload, signature] = token.split(".");
    if (!payload || !signature) return null;

    const expected = Buffer.from(sign(payload));
    const received = Buffer.from(signature);
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;

    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8")) as {
      sub?: string;
      scope?: SessionScope;
      exp?: number;
    };
    if (!parsed.sub || parsed.scope !== scope || !parsed.exp || parsed.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed.sub;
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [salt, hash] = stored.split(":");
    if (!salt || !hash) return false;
    const hashBuffer = Buffer.from(hash, "hex");
    const derivedHash = scryptSync(password, salt, 64);
    return hashBuffer.length === derivedHash.length && timingSafeEqual(hashBuffer, derivedHash);
  } catch {
    return false;
  }
}

export async function getSession(): Promise<{ userId: string } | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const userId = token ? verifyToken(token, "customer") : null;
  return userId ? { userId } : null;
}

export async function setSession(userId: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, createToken(userId, "customer", 60 * 60 * 24 * 30), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
    priority: "high",
  });
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

type AdminRequestCookieSource = {
  cookies: { get(name: string): { value: string } | undefined };
};

export async function getAdminSession(request?: AdminRequestCookieSource): Promise<string | null> {
  const cookieStore = request?.cookies ?? await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  const userId = token ? verifyToken(token, "admin") : null;
  if (!userId) return null;

  const admin = await prisma.user.findFirst({
    where: { id: userId, role: "ADMIN" },
    select: { id: true },
  });
  return admin?.id ?? null;
}

export async function setAdminSession(userId: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, createToken(userId, "admin", 60 * 60 * 8), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 60 * 60 * 8,
    path: "/",
    priority: "high",
  });
}

export async function clearAdminSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_SESSION_COOKIE);
}

/**
 * Creates the first administrator from deployment environment variables only
 * when the database has no administrator yet. There are intentionally no
 * default credentials in source code.
 */
export async function bootstrapAdministrator(): Promise<void> {
  const existingAdmin = await prisma.user.count({ where: { role: "ADMIN" } });
  if (existingAdmin > 0) return;

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;

  await prisma.user.upsert({
    where: { email },
    update: { role: "ADMIN" },
    create: {
      name: "Store Administrator",
      email,
      password: hashPassword(password),
      role: "ADMIN",
    },
  });
}

export async function requireAdmin(request?: AdminRequestCookieSource): Promise<{ ok: boolean; userId?: string }> {
  const userId = await getAdminSession(request);
  return userId ? { ok: true, userId } : { ok: false };
}
