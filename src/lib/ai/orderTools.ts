import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyOrderAccessToken } from "@/lib/orderAccess";
import {
  createAiOrderStatusTool,
  type AiOrderAuthorization,
  type AiOrderReader,
} from "@/lib/ai/orderSupport";

const orderStatusSelect = {
  orderNumber: true,
  userId: true,
  status: true,
  trackingNumber: true,
  createdAt: true,
  updatedAt: true,
  statusEvents: {
    where: { toStatus: { in: ["CONFIRMED", "SHIPPED", "DELIVERED"] } },
    orderBy: { createdAt: "asc" as const },
    select: { toStatus: true, createdAt: true },
  },
} satisfies Prisma.OrderSelect;

const prismaOrderReader: AiOrderReader = {
  async findAuthorizedOrder(query) {
    if (query.kind === "customer") {
      return prisma.order.findFirst({
        where: { orderNumber: query.orderNumber, userId: query.userId },
        select: orderStatusSelect,
      });
    }

    // This branch is reached only after the signed grant has been verified by
    // createAiOrderStatusTool. It intentionally never supports number-only lookup.
    return prisma.order.findUnique({
      where: { orderNumber: query.orderNumber },
      select: orderStatusSelect,
    });
  },
};

/**
 * Build the read-only order tool with authorization captured from trusted
 * request context. Never construct `authorization` from model arguments.
 */
export function createAiOrderTools(authorization: AiOrderAuthorization | null) {
  return {
    getOrderStatus: createAiOrderStatusTool({
      authorization,
      reader: prismaOrderReader,
      verifyGuestAccess: verifyOrderAccessToken,
    }),
  };
}

export type { AiOrderAuthorization } from "@/lib/ai/orderSupport";
