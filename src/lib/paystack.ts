import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";

const PAYSTACK_API_URL = "https://api.paystack.co";
export const PAYSTACK_ALLOWED_CHANNELS = ["card", "mobile_money"] as const;
export const TERMINAL_PAYMENT_ATTEMPT_STATUSES = [
  "SUCCESS",
  "FAILED",
  "ABANDONED",
  "EXPIRED",
  "REVERSED",
] as const;

export type PaystackEnvironment = "test" | "live";
export type PaystackTransaction = {
  id?: unknown;
  amount?: unknown;
  currency?: unknown;
  metadata?: unknown;
  reference?: unknown;
  status?: unknown;
  domain?: unknown;
  channel?: unknown;
  gateway_response?: unknown;
};

export type PaymentVerificationTarget = {
  attemptId: string;
  orderId: string;
  orderNumber: string;
  reference: string;
  expectedAmountMinor: number;
  currency: string;
};

type PaystackEnvelope<T> = {
  status?: boolean;
  message?: string;
  data?: T;
};

type InitializeResult = {
  authorization_url?: unknown;
  access_code?: unknown;
  reference?: unknown;
};

function metadataRecord(transaction: PaystackTransaction): Record<string, unknown> | null {
  let metadata = transaction.metadata;
  if (typeof metadata === "string") {
    try {
      metadata = JSON.parse(metadata);
    } catch {
      return null;
    }
  }
  return metadata && typeof metadata === "object" && !Array.isArray(metadata)
    ? metadata as Record<string, unknown>
    : null;
}

export function isPaystackEnabled(): boolean {
  return process.env.NEXT_PUBLIC_PAYSTACK_ENABLED === "true";
}

export function getPaystackEnvironment(): PaystackEnvironment {
  const value = process.env.PAYSTACK_ENVIRONMENT?.trim().toLowerCase();
  if (value === "test" || value === "live") return value;
  throw new Error("PAYSTACK_ENVIRONMENT must be either test or live");
}

export function getPaystackSecret(): string {
  const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secret) throw new Error("PAYSTACK_SECRET_KEY is not configured");
  const environment = getPaystackEnvironment();
  const requiredPrefix = environment === "test" ? "sk_test_" : "sk_live_";
  if (!secret.startsWith(requiredPrefix)) {
    throw new Error(`PAYSTACK_SECRET_KEY does not match PAYSTACK_ENVIRONMENT=${environment}`);
  }
  return secret;
}

export function getReservationTtlMinutes(): number {
  const configured = Number.parseInt(process.env.PAYSTACK_RESERVATION_TTL_MINUTES ?? "15", 10);
  return Number.isInteger(configured) && configured >= 5 && configured <= 60 ? configured : 15;
}

export function generatePaystackReference(): string {
  return `LMP-${Date.now().toString(36).toUpperCase()}-${randomBytes(16).toString("hex").toUpperCase()}`;
}

export function hashPaystackEvent(rawBody: string): string {
  return createHash("sha256").update(rawBody).digest("hex");
}

export function verifyPaystackSignature(body: string, signature: string | null, secret: string): boolean {
  if (!signature || !/^[a-f0-9]{128}$/i.test(signature)) return false;
  const expected = Buffer.from(createHmac("sha512", secret).update(body).digest("hex"), "utf8");
  const received = Buffer.from(signature, "utf8");
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export function getPaystackReference(transaction: PaystackTransaction): string | null {
  return typeof transaction.reference === "string" && transaction.reference.length > 0
    ? transaction.reference
    : null;
}

export function getPaystackOrderNumber(transaction: PaystackTransaction): string | null {
  const value = metadataRecord(transaction)?.orderNumber;
  return typeof value === "string" && value.length > 0 ? value : null;
}

export function getPaystackTransactionId(transaction: PaystackTransaction): string | null {
  if (typeof transaction.id === "string" && /^\d+$/.test(transaction.id)) return transaction.id;
  if (typeof transaction.id === "number" && Number.isSafeInteger(transaction.id) && transaction.id >= 0) {
    return String(transaction.id);
  }
  return null;
}

export function validatePaystackTransaction(
  transaction: PaystackTransaction,
  target: PaymentVerificationTarget,
  environment: PaystackEnvironment
): { ok: true; transactionId: string; channel: typeof PAYSTACK_ALLOWED_CHANNELS[number] } | { ok: false; reason: string } {
  if (transaction.status !== "success") return { ok: false, reason: "STATUS_MISMATCH" };
  if (getPaystackReference(transaction) !== target.reference) return { ok: false, reason: "REFERENCE_MISMATCH" };
  if (!Number.isSafeInteger(transaction.amount) || transaction.amount !== target.expectedAmountMinor) {
    return { ok: false, reason: "AMOUNT_MISMATCH" };
  }
  if (typeof transaction.currency !== "string" || transaction.currency.toUpperCase() !== "GHS" || target.currency !== "GHS") {
    return { ok: false, reason: "CURRENCY_MISMATCH" };
  }
  const metadata = metadataRecord(transaction);
  if (
    metadata?.orderId !== target.orderId ||
    metadata?.orderNumber !== target.orderNumber ||
    metadata?.paymentAttemptId !== target.attemptId
  ) {
    return { ok: false, reason: "METADATA_MISMATCH" };
  }
  if (transaction.domain !== environment) return { ok: false, reason: "DOMAIN_MISMATCH" };
  if (!PAYSTACK_ALLOWED_CHANNELS.includes(transaction.channel as typeof PAYSTACK_ALLOWED_CHANNELS[number])) {
    return { ok: false, reason: "CHANNEL_MISMATCH" };
  }
  const transactionId = getPaystackTransactionId(transaction);
  if (!transactionId) return { ok: false, reason: "TRANSACTION_ID_INVALID" };
  return {
    ok: true,
    transactionId,
    channel: transaction.channel as typeof PAYSTACK_ALLOWED_CHANNELS[number],
  };
}

async function paystackRequest<T>(
  path: string,
  init: RequestInit,
  fetchImpl: typeof fetch = fetch
): Promise<T> {
  const response = await fetchImpl(`${PAYSTACK_API_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${getPaystackSecret()}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
    signal: init.signal ?? AbortSignal.timeout(10_000),
  });
  const payload = await response.json() as PaystackEnvelope<T>;
  if (!response.ok || payload.status !== true || !payload.data) {
    throw new Error(`PAYSTACK_API:${response.status}:${payload.message ?? "Request failed"}`);
  }
  return payload.data;
}

export async function initializePaystackTransaction(input: {
  email: string;
  amountMinor: number;
  reference: string;
  callbackUrl: string;
  metadata: { orderId: string; orderNumber: string; paymentAttemptId: string };
}, fetchImpl: typeof fetch = fetch): Promise<{ authorizationUrl: string; accessCode: string }> {
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) {
    throw new Error("PAYSTACK_AMOUNT_INVALID");
  }
  const data = await paystackRequest<InitializeResult>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: input.email,
      amount: input.amountMinor,
      currency: "GHS",
      reference: input.reference,
      callback_url: input.callbackUrl,
      channels: [...PAYSTACK_ALLOWED_CHANNELS],
      metadata: input.metadata,
    }),
  }, fetchImpl);
  if (
    data.reference !== input.reference ||
    typeof data.authorization_url !== "string" ||
    !/^https:\/\/[a-z0-9.-]*paystack\.com\//i.test(data.authorization_url) ||
    typeof data.access_code !== "string"
  ) {
    throw new Error("PAYSTACK_INITIALIZE_RESPONSE_INVALID");
  }
  return { authorizationUrl: data.authorization_url, accessCode: data.access_code };
}

export async function verifyPaystackTransaction(
  reference: string,
  fetchImpl: typeof fetch = fetch
): Promise<PaystackTransaction> {
  if (!/^[A-Za-z0-9._=-]{8,100}$/.test(reference)) throw new Error("PAYSTACK_REFERENCE_INVALID");
  return paystackRequest<PaystackTransaction>(`/transaction/verify/${encodeURIComponent(reference)}`, {
    method: "GET",
  }, fetchImpl);
}

export async function initializePaystackRefund(input: {
  reference: string;
  amountMinor: number;
  note: string;
}, fetchImpl: typeof fetch = fetch): Promise<{ providerRefundId: string; status: string }> {
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) throw new Error("PAYSTACK_REFUND_AMOUNT_INVALID");
  const data = await paystackRequest<Record<string, unknown>>("/refund", {
    method: "POST",
    body: JSON.stringify({
      transaction: input.reference,
      amount: input.amountMinor,
      currency: "GHS",
      customer_note: input.note,
      merchant_note: input.note,
    }),
  }, fetchImpl);
  const id = typeof data.id === "string" && /^\d+$/.test(data.id)
    ? data.id
    : typeof data.id === "number" && Number.isSafeInteger(data.id) && data.id >= 0
      ? String(data.id)
      : null;
  if (!id) throw new Error("PAYSTACK_REFUND_ID_INVALID");
  return { providerRefundId: id, status: typeof data.status === "string" ? data.status : "pending" };
}

export function isTerminalPaymentAttemptStatus(status: string): boolean {
  return TERMINAL_PAYMENT_ATTEMPT_STATUSES.includes(status as typeof TERMINAL_PAYMENT_ATTEMPT_STATUSES[number]);
}
