import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const localStore = new Map<string, number[]>();
const distributedLimiters = new Map<string, Ratelimit>();
let localOperations = 0;

function distributedLimiter(limit: number, windowMs: number): Ratelimit | null {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) return null;
  const cacheKey = `${limit}:${windowMs}`;
  const existing = distributedLimiters.get(cacheKey);
  if (existing) return existing;

  const seconds = Math.max(1, Math.ceil(windowMs / 1000));
  const limiter = new Ratelimit({
    redis: Redis.fromEnv(),
    limiter: Ratelimit.slidingWindow(limit, `${seconds} s`),
    analytics: true,
    prefix: "lampsi",
  });
  distributedLimiters.set(cacheKey, limiter);
  return limiter;
}

function localRateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  localOperations += 1;
  if (localOperations % 500 === 0 || localStore.size > 5_000) {
    for (const [storedKey, timestamps] of localStore) {
      const active = timestamps.filter((timestamp) => timestamp > now - 24 * 60 * 60 * 1000);
      if (active.length) localStore.set(storedKey, active);
      else localStore.delete(storedKey);
    }
  }
  const recent = (localStore.get(key) ?? []).filter((timestamp) => timestamp > now - windowMs);
  if (recent.length >= limit) return false;
  recent.push(now);
  localStore.set(key, recent);
  return true;
}

export async function rateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  const remote = distributedLimiter(limit, windowMs);
  if (remote) {
    try {
      return (await remote.limit(key)).success;
    } catch (error) {
      console.warn("[rate-limit] Distributed limiter unavailable; using the bounded per-instance fallback.", error instanceof Error ? error.name : "UnknownError");
    }
  }
  return localRateLimit(key, limit, windowMs);
}

export function getClientIp(req: { headers: { get: (key: string) => string | null } }): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip") ?? "unknown";
}

export const LIMITS = {
  login: { limit: 10, windowMs: 60_000 },
  register: { limit: 5, windowMs: 60_000 },
  checkout: { limit: 8, windowMs: 60_000 },
  phoneSignup: { limit: 3, windowMs: 60_000 },
  review: { limit: 5, windowMs: 60_000 },
  passwordReset: { limit: 5, windowMs: 15 * 60_000 },
  passwordResetSubmit: { limit: 10, windowMs: 15 * 60_000 },
  paymentVerify: { limit: 20, windowMs: 60_000 },
  stockNotify: { limit: 5, windowMs: 60_000 },
  couponValidate: { limit: 20, windowMs: 60_000 },
  giftCardValidate: { limit: 20, windowMs: 60_000 },
  aiChatIp: { limit: 12, windowMs: 60_000 },
  aiChatPrincipal: { limit: 20, windowMs: 60_000 },
  aiHandoff: { limit: 3, windowMs: 15 * 60_000 },
  aiAction: { limit: 30, windowMs: 60_000 },
  write: { limit: 10, windowMs: 60_000 },
} as const;
