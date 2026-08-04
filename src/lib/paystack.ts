import { createHmac, timingSafeEqual } from "crypto";

export type PaystackTransaction = {
  amount?: unknown;
  currency?: unknown;
  metadata?: unknown;
  reference?: unknown;
  status?: unknown;
};

type PayableOrder = {
  orderNumber: string;
  paystackRef: string | null;
  total: number;
};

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
  let metadata = transaction.metadata;

  if (typeof metadata === "string") {
    try {
      metadata = JSON.parse(metadata);
    } catch {
      return null;
    }
  }

  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return null;
  const orderNumber = (metadata as Record<string, unknown>).orderNumber;
  return typeof orderNumber === "string" && orderNumber.length > 0 ? orderNumber : null;
}

export function paystackTransactionMatchesOrder(
  transaction: PaystackTransaction,
  order: PayableOrder
): boolean {
  const reference = getPaystackReference(transaction);
  const amount = transaction.amount;
  const currency = transaction.currency;

  return (
    transaction.status === "success" &&
    reference !== null &&
    order.paystackRef === reference &&
    getPaystackOrderNumber(transaction) === order.orderNumber &&
    typeof amount === "number" &&
    Number.isSafeInteger(amount) &&
    amount === Math.round(order.total * 100) &&
    typeof currency === "string" &&
    currency.toUpperCase() === "GHS"
  );
}
