export const ORDER_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
] as const;

export const PAYMENT_STATUSES = [
  "PENDING",
  "PAID",
  "FAILED",
  "REFUND_PENDING",
  "REFUNDED",
  "REVERSED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ["CONFIRMED", "PROCESSING", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

const PAYMENT_TRANSITIONS: Record<PaymentStatus, readonly PaymentStatus[]> = {
  PENDING: ["PAID", "FAILED"],
  PAID: ["REFUND_PENDING", "REVERSED"],
  FAILED: ["PENDING", "PAID"],
  REFUND_PENDING: ["PAID", "REFUNDED"],
  REFUNDED: [],
  REVERSED: ["REFUNDED"],
};

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && ORDER_STATUSES.includes(value as OrderStatus);
}

export function isPaymentStatus(value: unknown): value is PaymentStatus {
  return typeof value === "string" && PAYMENT_STATUSES.includes(value as PaymentStatus);
}

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return from === to || ORDER_TRANSITIONS[from].includes(to);
}

export function canTransitionPayment(from: PaymentStatus, to: PaymentStatus): boolean {
  return from === to || PAYMENT_TRANSITIONS[from].includes(to);
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateDeliveryFee(input: {
  subtotal: number;
  deliveryMethod: "standard" | "express" | "pickup";
  standardFee: number;
  expressFee: number;
  pickupFee: number;
  freeDeliveryThreshold: number;
}): number {
  const {
    subtotal,
    deliveryMethod,
    standardFee,
    expressFee,
    pickupFee,
    freeDeliveryThreshold,
  } = input;

  if (
    deliveryMethod === "standard" &&
    freeDeliveryThreshold > 0 &&
    roundMoney(subtotal) >= roundMoney(freeDeliveryThreshold)
  ) {
    return 0;
  }

  if (deliveryMethod === "express") return roundMoney(Math.max(0, expressFee));
  if (deliveryMethod === "pickup") return roundMoney(Math.max(0, pickupFee));
  return roundMoney(Math.max(0, standardFee));
}

export function calculateDiscount(input: {
  type: string;
  value: number;
  subtotal: number;
}): number {
  const { type, value, subtotal } = input;
  const raw = type === "PERCENTAGE" ? (subtotal * value) / 100 : value;
  return roundMoney(Math.min(Math.max(0, raw), Math.max(0, subtotal)));
}

export function normalizeVariantOptionKey(size?: string | null, color?: string | null): string {
  const normalizedSize = size?.trim().toLowerCase() || "_";
  const normalizedColor = color?.trim().toLowerCase() || "_";
  return `${normalizedSize}|${normalizedColor}`;
}

export function canCustomerRequestCancellation(status: string): boolean {
  return ["PENDING", "CONFIRMED", "PROCESSING"].includes(status);
}

export function canCustomerRequestReturn(status: string): boolean {
  return status === "DELIVERED";
}
