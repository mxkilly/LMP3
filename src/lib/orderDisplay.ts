import type { OrderStatus, PaymentStatus } from "./commerceRules";

export const CUSTOMER_ORDER_STEPS = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
] as const satisfies readonly OrderStatus[];

export const CUSTOMER_ORDER_STATUS: Record<OrderStatus, {
  label: string;
  stageLabel: string;
  description: string;
}> = {
  PENDING: {
    label: "Order Placed / Awaiting Confirmation",
    stageLabel: "Order Placed",
    description: "We've received your order.",
  },
  CONFIRMED: {
    label: "Confirmed",
    stageLabel: "Confirmed",
    description: "Your order has been confirmed.",
  },
  PROCESSING: {
    label: "Processing",
    stageLabel: "Processing",
    description: "We're preparing your order for shipment.",
  },
  SHIPPED: {
    label: "Shipped",
    stageLabel: "Shipped",
    description: "Your order is on the way.",
  },
  DELIVERED: {
    label: "Delivered",
    stageLabel: "Delivered",
    description: "Your order has been delivered.",
  },
  CANCELLED: {
    label: "Cancelled",
    stageLabel: "Cancelled",
    description: "This order has been cancelled.",
  },
};

export const CUSTOMER_PAYMENT_STATUS: Record<PaymentStatus, string> = {
  PENDING: "Payment Pending",
  PAID: "Paid",
  FAILED: "Failed",
  REFUND_PENDING: "Refund Pending",
  REFUNDED: "Refunded",
  REVERSED: "Payment Reversed",
};

function hasOwn<T extends object>(value: T, key: PropertyKey): key is keyof T {
  return Object.prototype.hasOwnProperty.call(value, key);
}

export function customerOrderStatus(status?: string | null) {
  return CUSTOMER_ORDER_STATUS[status && hasOwn(CUSTOMER_ORDER_STATUS, status) ? status : "PENDING"];
}

export function customerPaymentStatusLabel(status?: string | null): string {
  return status && hasOwn(CUSTOMER_PAYMENT_STATUS, status)
    ? CUSTOMER_PAYMENT_STATUS[status]
    : "Payment status unavailable";
}

export function orderStageState(
  orderStatus: string,
  stage: (typeof CUSTOMER_ORDER_STEPS)[number]
): "completed" | "current" | "upcoming" {
  const currentIndex = CUSTOMER_ORDER_STEPS.indexOf(
    hasOwn(CUSTOMER_ORDER_STATUS, orderStatus) && orderStatus !== "CANCELLED" ? orderStatus : "PENDING"
  );
  const stageIndex = CUSTOMER_ORDER_STEPS.indexOf(stage);
  if (stageIndex < currentIndex) return "completed";
  if (stageIndex === currentIndex) return "current";
  return "upcoming";
}
