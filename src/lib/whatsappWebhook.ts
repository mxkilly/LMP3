import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const WHATSAPP_DELIVERY_STATUS_RANK = {
  SENT: 10,
  DELIVERED: 20,
  FAILED: 25,
  READ: 30,
} as const;

export type WhatsAppDeliveryStatus = keyof typeof WHATSAPP_DELIVERY_STATUS_RANK;

export interface WhatsAppDeliveryEvent {
  providerMessageId: string;
  status: WhatsAppDeliveryStatus;
  occurredAt: Date;
  errorCode: string | null;
  errorMessage: string | null;
}

export interface WhatsAppDeliveryState {
  deliveryStatus: WhatsAppDeliveryStatus;
  deliveryStatusRank: number;
  deliveryStatusAt: Date;
  deliveredAt: Date | null;
  readAt: Date | null;
  failedAt: Date | null;
  errorCode: string | null;
  errorMessage: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeSecretEqual(left: string, right: string): boolean {
  const leftDigest = createHash("sha256").update(left).digest();
  const rightDigest = createHash("sha256").update(right).digest();
  return timingSafeEqual(leftDigest, rightDigest);
}

export function verifyWhatsAppWebhookChallenge(
  input: { mode: string | null; token: string | null; challenge: string | null },
  expectedToken: string
): string | null {
  if (!expectedToken || input.mode !== "subscribe" || !input.token || !input.challenge) return null;
  return safeSecretEqual(input.token, expectedToken) ? input.challenge : null;
}

export function verifyWhatsAppWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string
): boolean {
  if (!appSecret || !signatureHeader || !/^sha256=[a-f0-9]{64}$/i.test(signatureHeader)) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody).digest("hex");
  return safeSecretEqual(signatureHeader.slice(7).toLowerCase(), expected);
}

function normalizedError(status: Record<string, unknown>): { errorCode: string | null; errorMessage: string | null } {
  const errors = Array.isArray(status.errors) ? status.errors : [];
  const first = isRecord(errors[0]) ? errors[0] : null;
  if (!first) return { errorCode: null, errorMessage: null };
  const errorData = isRecord(first.error_data) ? first.error_data : null;
  const title = typeof first.title === "string" ? first.title : typeof first.message === "string" ? first.message : "Provider reported delivery failure";
  const detail = typeof errorData?.details === "string" ? errorData.details : "";
  return {
    errorCode: String(first.code ?? "PROVIDER_DELIVERY_FAILED").slice(0, 80),
    errorMessage: `${title}${detail ? `: ${detail}` : ""}`.replace(/[\r\n]+/g, " ").slice(0, 240),
  };
}

function parseStatus(value: unknown): WhatsAppDeliveryEvent | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.status !== "string") return null;
  const providerMessageId = value.id.trim().slice(0, 255);
  const status = value.status.trim().toUpperCase();
  if (!providerMessageId || !(status in WHATSAPP_DELIVERY_STATUS_RANK)) return null;
  const timestampSeconds = typeof value.timestamp === "string" || typeof value.timestamp === "number"
    ? Number(value.timestamp)
    : Number.NaN;
  if (!Number.isFinite(timestampSeconds) || timestampSeconds <= 0) return null;
  const occurredAt = new Date(timestampSeconds * 1_000);
  if (Number.isNaN(occurredAt.getTime())) return null;
  const failure = status === "FAILED" ? normalizedError(value) : { errorCode: null, errorMessage: null };
  return {
    providerMessageId,
    status: status as WhatsAppDeliveryStatus,
    occurredAt,
    ...failure,
  };
}

export function parseWhatsAppStatusWebhook(payload: unknown): {
  ok: boolean;
  events: WhatsAppDeliveryEvent[];
} {
  if (!isRecord(payload) || payload.object !== "whatsapp_business_account" || !Array.isArray(payload.entry)) {
    return { ok: false, events: [] };
  }

  const events: WhatsAppDeliveryEvent[] = [];
  for (const entry of payload.entry) {
    if (!isRecord(entry) || !Array.isArray(entry.changes)) continue;
    for (const change of entry.changes) {
      if (!isRecord(change) || change.field !== "messages" || !isRecord(change.value) || !Array.isArray(change.value.statuses)) continue;
      for (const status of change.value.statuses) {
        const event = parseStatus(status);
        if (event) events.push(event);
      }
    }
  }
  return { ok: true, events };
}

export function buildWhatsAppDeliveryUpdateData(event: WhatsAppDeliveryEvent) {
  const common = {
    deliveryStatus: event.status,
    deliveryStatusRank: WHATSAPP_DELIVERY_STATUS_RANK[event.status],
    deliveryStatusAt: event.occurredAt,
  };
  if (event.status === "DELIVERED") {
    return { ...common, deliveredAt: event.occurredAt, errorCode: null, errorMessage: null };
  }
  if (event.status === "READ") {
    return { ...common, readAt: event.occurredAt, errorCode: null, errorMessage: null };
  }
  if (event.status === "FAILED") {
    return { ...common, failedAt: event.occurredAt, errorCode: event.errorCode, errorMessage: event.errorMessage };
  }
  return common;
}

export function advanceWhatsAppDeliveryState(
  current: WhatsAppDeliveryState | null,
  event: WhatsAppDeliveryEvent
): WhatsAppDeliveryState {
  const incomingRank = WHATSAPP_DELIVERY_STATUS_RANK[event.status];
  if (
    current &&
    (incomingRank <= current.deliveryStatusRank || event.occurredAt < current.deliveryStatusAt)
  ) return current;

  return {
    deliveryStatus: event.status,
    deliveryStatusRank: incomingRank,
    deliveryStatusAt: event.occurredAt,
    deliveredAt: event.status === "DELIVERED" ? event.occurredAt : current?.deliveredAt ?? null,
    readAt: event.status === "READ" ? event.occurredAt : current?.readAt ?? null,
    failedAt: event.status === "FAILED" ? event.occurredAt : current?.failedAt ?? null,
    errorCode: event.status === "FAILED" ? event.errorCode : null,
    errorMessage: event.status === "FAILED" ? event.errorMessage : null,
  };
}
