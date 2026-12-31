"use client";

import type { ProductInteractionType } from "./productDiscovery";

export const DISCOVERY_CONSENT_KEY = "lampsi_analytics_consent";
export const DISCOVERY_SESSION_KEY = "lampsi_discovery_session";
export const RECENTLY_VIEWED_KEY = "lampsi_recently_viewed";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type UuidFactory = () => string;
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidBrowserSessionId(value: string | null): value is string {
  return typeof value === "string" && UUID_V4.test(value);
}

function browserStorage(): StorageLike | null {
  return typeof window === "undefined" ? null : window.localStorage;
}

export function analyticsConsentGranted(storage: StorageLike | null = browserStorage()): boolean {
  return storage?.getItem(DISCOVERY_CONSENT_KEY) === "granted";
}

export function recentProductIds(currentId?: string): string[] {
  try {
    if (!analyticsConsentGranted()) return [];
    const saved: unknown = JSON.parse(localStorage.getItem(RECENTLY_VIEWED_KEY) || "[]");
    const ids = Array.isArray(saved) ? saved.filter((id): id is string =>
      typeof id === "string" && /^[\w-]{1,100}$/.test(id) && id !== currentId) : [];
    const recent = Array.from(new Set(ids)).slice(0, 10);
    if (currentId) localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify([currentId, ...recent].slice(0, 10)));
    return recent;
  } catch {
    return [];
  }
}

export function discoverySessionId(
  storage: StorageLike | null = browserStorage(),
  createUuid: UuidFactory = () => crypto.randomUUID(),
): string | null {
  if (!storage || !analyticsConsentGranted(storage)) return null;
  const stored = storage.getItem(DISCOVERY_SESSION_KEY);
  if (isValidBrowserSessionId(stored)) return stored;
  const next = createUuid();
  if (!isValidBrowserSessionId(next)) return null;
  storage.setItem(DISCOVERY_SESSION_KEY, next);
  return next;
}

export function discoveryRequestHeaders(
  storage: StorageLike | null = browserStorage(),
  createUuid?: UuidFactory,
): Record<string, string> {
  const sessionId = discoverySessionId(storage, createUuid);
  return sessionId ? { "x-lampsi-discovery-session": sessionId } : {};
}

export function recordProductInteraction(productId: string, eventType: ProductInteractionType): void {
  const storage = browserStorage();
  const sessionId = discoverySessionId(storage);
  if (!sessionId) return;
  void fetch("/api/analytics/product-interaction", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId, eventType, sessionId }),
    keepalive: true,
  }).catch(() => {
    // Optional analytics must never affect shopping.
  });
}
