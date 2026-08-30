import "server-only";

import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAiConversation } from "@/lib/ai/conversations";
import {
  extractAiAttributionCandidates,
  settleAiAttributionWithinDeadline,
  validateAiCartAttribution,
  type AiAttributionCartLine,
  type AiAttributionReader,
  type ValidatedAiAttribution,
} from "@/lib/ai/commerceAttribution";
import { resolveAiPrincipal, type AiPrincipal } from "@/lib/ai/security";
import {
  persistCompletedAiOrderAttribution,
  type CompletedAiOrderAttributionRepository,
} from "@/lib/ai/orderAttribution";

export type ResolvedAiCartAttribution = {
  attributions: ValidatedAiAttribution[];
  principalHash: string | null;
  setCookie?: string;
};

const EMPTY_ATTRIBUTION: ResolvedAiCartAttribution = {
  attributions: [],
  principalHash: null,
};

function utcDay(date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function requestKey(prefix: string, values: string[]): string {
  const digest = createHash("sha256").update(values.join("\u001f")).digest("hex");
  return `${prefix}:${digest}`;
}

function readerFor(principal: AiPrincipal): AiAttributionReader {
  return {
    async ownsConversation(conversationId) {
      try {
        await requireAiConversation(conversationId, principal);
        return true;
      } catch {
        return false;
      }
    },
    async hasSourceEvent(input) {
      const event = await prisma.aiUsage.findFirst({
        where: {
          conversationId: input.conversationId,
          productId: input.productId,
          eventType: input.eventType,
          status: "SUCCESS",
        },
        select: { id: true },
      });
      return Boolean(event);
    },
  };
}

/** Resolve only server-proven attribution; every failure becomes unassisted. */
export async function resolveAiCartAttribution(
  request: NextRequest,
  lines: AiAttributionCartLine[]
): Promise<ResolvedAiCartAttribution> {
  if (!extractAiAttributionCandidates(lines).length) return EMPTY_ATTRIBUTION;
  try {
    const principal = await resolveAiPrincipal(request);
    const attributions = await validateAiCartAttribution({
      lines,
      principal,
      reader: readerFor(principal),
    });
    if (!attributions.length) return EMPTY_ATTRIBUTION;
    return {
      attributions,
      principalHash: principal.principalHash,
      ...(principal.kind === "guest" && principal.setCookie ? { setCookie: principal.setCookie } : {}),
    };
  } catch {
    return EMPTY_ATTRIBUTION;
  }
}

/** Checkout-facing resolver: optional database reads get a strict time budget. */
export function resolveAiCartAttributionWithinDeadline(
  request: NextRequest,
  lines: AiAttributionCartLine[],
): Promise<ResolvedAiCartAttribution> {
  return settleAiAttributionWithinDeadline(
    resolveAiCartAttribution(request, lines),
    EMPTY_ATTRIBUTION,
  );
}

export async function recordAiCheckoutStarted(input: ResolvedAiCartAttribution): Promise<number> {
  if (!input.principalHash || !input.attributions.length) return 0;
  const day = utcDay();
  const results = await Promise.allSettled(input.attributions.map((attribution) =>
    prisma.aiUsage.create({
      data: {
        conversationId: attribution.conversationId,
        principalHash: input.principalHash!,
        day,
        eventType: "CHECKOUT_STARTED",
        requestKey: requestKey("ai-checkout", [
          attribution.conversationId,
          day.toISOString(),
          ...[...attribution.productIds].sort(),
        ]),
        status: "SUCCESS",
      },
    })
  ));
  return results.filter((result) => result.status === "fulfilled").length;
}

/**
 * Runs only after the order transaction has committed. The durable marker and
 * each event are independent best-effort writes so none can affect checkout.
 */
export async function recordCompletedAiOrderAttribution(input: {
  orderId: string;
  resolved: ResolvedAiCartAttribution;
  completedAt?: Date;
}): Promise<void> {
  const repository: CompletedAiOrderAttributionRepository = {
    async markOrder(entry) {
      const result = await prisma.order.updateMany({
        where: { id: entry.orderId, aiAssistedAt: null },
        data: { aiAssistedAt: entry.completedAt, aiAttributionSource: entry.source },
      });
      return result.count === 1;
    },
    async createOrderEvent(entry) {
      await prisma.aiUsage.create({
        data: {
          conversationId: entry.conversationId,
          principalHash: entry.principalHash,
          day: utcDay(entry.completedAt),
          eventType: "ORDER_COMPLETED",
          orderId: entry.orderId,
          requestKey: requestKey("ai-order", [entry.orderId, entry.conversationId]),
          status: "SUCCESS",
        },
      });
      return true;
    },
  };
  await persistCompletedAiOrderAttribution({
    orderId: input.orderId,
    principalHash: input.resolved.principalHash,
    attributions: input.resolved.attributions,
    completedAt: input.completedAt,
  }, repository);
}
