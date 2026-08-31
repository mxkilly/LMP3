import { z } from "zod";

export const AI_ORDER_TOOL_NAME = "get_order_status" as const;

/** Model-visible arguments. Authorization is deliberately absent. */
export const aiOrderStatusInputSchema = z.object({
  orderNumber: z.string().trim().min(3).max(80).regex(/^LMP-[A-Z0-9-]+$/, "Enter a valid LAMPSI order number."),
}).strict();

export type AiOrderStatusInput = z.infer<typeof aiOrderStatusInputSchema>;

/**
 * Server-created authorization supplied when the tool registry is built. It
 * must never be populated from model arguments.
 */
export type AiOrderAuthorization =
  | { kind: "customer"; userId: string }
  | { kind: "guest"; orderNumber: string; accessToken: string };

export type AiOrderStatusEvent = {
  toStatus: string;
  createdAt: Date;
};

export type AiOrderRecord = {
  orderNumber: string;
  /** Internal ownership field used for defense-in-depth; never returned to the model. */
  userId: string | null;
  status: string;
  trackingNumber: string | null;
  createdAt: Date;
  updatedAt: Date;
  statusEvents: AiOrderStatusEvent[];
};

export type AiOrderReader = {
  findAuthorizedOrder(query:
    | { kind: "customer"; orderNumber: string; userId: string }
    | { kind: "guest"; orderNumber: string }
  ): Promise<AiOrderRecord | null>;
};

export type AiOrderStatusData = {
  orderNumber: string;
  status: string;
  trackingNumber: string | null;
  placedAt: string;
  confirmedAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  lastUpdatedAt: string;
  links: {
    tracking: string;
    accountOrder: string | null;
    support: "/contact";
    refundPolicy: "/refund-cancellation-policy";
  };
};

export type AiOrderStatusResult =
  | { ok: true; tool: typeof AI_ORDER_TOOL_NAME; data: AiOrderStatusData }
  | {
      ok: false;
      tool: typeof AI_ORDER_TOOL_NAME;
      error: {
        code: "INVALID_ARGUMENTS" | "ORDER_ACCESS_REQUIRED" | "ORDER_UNAVAILABLE";
        message: string;
      };
    };

const UNAVAILABLE_RESULT: AiOrderStatusResult = {
  ok: false,
  tool: AI_ORDER_TOOL_NAME,
  error: {
    code: "ORDER_UNAVAILABLE",
    message: "I couldn’t verify that order. Use the secure tracking link from your confirmation email or sign in to your LAMPSI account.",
  },
};

function firstStatusTimestamp(events: AiOrderStatusEvent[], status: string): string | null {
  const event = events.find((candidate) => candidate.toStatus === status);
  return event?.createdAt.toISOString() ?? null;
}

function safeOrderData(order: AiOrderRecord, authorization: AiOrderAuthorization): AiOrderStatusData {
  const encodedOrderNumber = encodeURIComponent(order.orderNumber);
  return {
    orderNumber: order.orderNumber,
    status: order.status,
    trackingNumber: order.trackingNumber,
    placedAt: order.createdAt.toISOString(),
    confirmedAt: firstStatusTimestamp(order.statusEvents, "CONFIRMED"),
    shippedAt: firstStatusTimestamp(order.statusEvents, "SHIPPED"),
    deliveredAt: firstStatusTimestamp(order.statusEvents, "DELIVERED"),
    lastUpdatedAt: order.updatedAt.toISOString(),
    links: {
      tracking: `/track/${encodedOrderNumber}`,
      accountOrder: authorization.kind === "customer" ? `/account/orders/${encodedOrderNumber}` : null,
      support: "/contact",
      refundPolicy: "/refund-cancellation-policy",
    },
  };
}

export function createAiOrderStatusTool(input: {
  authorization: AiOrderAuthorization | null;
  reader: AiOrderReader;
  verifyGuestAccess: (orderNumber: string, accessToken: string) => boolean;
}) {
  return async function getOrderStatus(rawArguments: unknown): Promise<AiOrderStatusResult> {
    const parsed = aiOrderStatusInputSchema.safeParse(rawArguments);
    if (!parsed.success) {
      return {
        ok: false,
        tool: AI_ORDER_TOOL_NAME,
        error: { code: "INVALID_ARGUMENTS", message: "Enter a valid LAMPSI order number." },
      };
    }

    const authorization = input.authorization;
    if (!authorization) {
      return {
        ok: false,
        tool: AI_ORDER_TOOL_NAME,
        error: {
          code: "ORDER_ACCESS_REQUIRED",
          message: "Sign in or open the secure tracking link from your confirmation email before checking an order here.",
        },
      };
    }

    const { orderNumber } = parsed.data;
    if (authorization.kind === "guest") {
      if (
        authorization.orderNumber !== orderNumber ||
        !input.verifyGuestAccess(orderNumber, authorization.accessToken)
      ) {
        return UNAVAILABLE_RESULT;
      }
    }

    try {
      const order = await input.reader.findAuthorizedOrder(
        authorization.kind === "customer"
          ? { kind: "customer", orderNumber, userId: authorization.userId }
          : { kind: "guest", orderNumber }
      );
      if (!order || order.orderNumber !== orderNumber) return UNAVAILABLE_RESULT;
      if (authorization.kind === "customer" && order.userId !== authorization.userId) return UNAVAILABLE_RESULT;
      return { ok: true, tool: AI_ORDER_TOOL_NAME, data: safeOrderData(order, authorization) };
    } catch {
      return UNAVAILABLE_RESULT;
    }
  };
}
