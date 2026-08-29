import "server-only";

import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type AiUsageStatus = "SUCCESS" | "FAILED" | "RATE_LIMITED" | "BLOCKED" | "TIMEOUT";

function utcDay(date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function classifyAiIntent(message: string): string {
  const text = message.toLowerCase();
  const mappings: Array<[string, RegExp]> = [
    ["DELIVERY", /\b(deliver|delivery|shipping|shipped|arrive|tracking)\b/],
    ["ORDER", /\b(order|confirmed|confirmation)\b/],
    ["RETURNS", /\b(return|refund|cancel|exchange)\b/],
    ["AVAILABILITY", /\b(stock|available|availability)\b/],
    ["SIZE", /\b(size|fit|measurement)\b/],
    ["WEDDING", /\bwedding\b/],
    ["BIRTHDAY", /\bbirthday\b/],
    ["CHURCH", /\bchurch\b/],
    ["GRADUATION", /\bgraduation\b/],
    ["IMAGE_STYLE", /\b(photo|image|picture|similar)\b/],
    ["OUTFIT", /\b(outfit|wear|style|match|look)\b/],
  ];
  return mappings.find(([, pattern]) => pattern.test(text))?.[0] ?? "OTHER";
}

export async function beginAiUsage(input: {
  conversationId: string;
  principalHash: string;
  model: string;
  dailyLimit: number;
  message: string;
  imageCount: number;
}) {
  const day = utcDay();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await prisma.$transaction(async (tx) => {
        const used = await tx.aiUsage.count({ where: { eventType: "RESPONSE", day } });
        const allowed = used < input.dailyLimit;
        const usage = await tx.aiUsage.create({
          data: {
            conversationId: input.conversationId,
            requestKey: randomUUID(),
            principalHash: input.principalHash,
            day,
            model: input.model,
            intent: classifyAiIntent(input.message),
            imageCount: input.imageCount,
            status: allowed ? "SUCCESS" : "RATE_LIMITED",
            errorCode: allowed ? null : "DAILY_LIMIT",
          },
        });
        return { allowed, usageId: usage.id, usedToday: used + 1 };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2034" || attempt === 2) throw error;
    }
  }
  throw new Error("Unable to reserve AI usage capacity.");
}

export async function finishAiUsage(input: {
  usageId: string;
  status: AiUsageStatus;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  toolCallCount?: number;
  recommendationCount?: number;
  latencyMs: number;
  errorCode?: string | null;
}) {
  await prisma.aiUsage.update({
    where: { id: input.usageId },
    data: {
      status: input.status,
      inputTokens: Math.max(0, input.inputTokens ?? 0),
      outputTokens: Math.max(0, input.outputTokens ?? 0),
      totalTokens: Math.max(0, input.totalTokens ?? 0),
      toolCallCount: Math.max(0, input.toolCallCount ?? 0),
      recommendationCount: Math.max(0, input.recommendationCount ?? 0),
      latencyMs: Math.max(0, input.latencyMs),
      errorCode: input.errorCode?.slice(0, 80) || null,
    },
  }).catch(() => undefined);
}

export async function recordAiConversion(input: {
  conversationId: string;
  principalHash: string;
  productId: string;
  eventType: "PRODUCT_CLICK" | "ADD_TO_BAG";
}) {
  return prisma.aiUsage.create({
    data: {
      conversationId: input.conversationId,
      principalHash: input.principalHash,
      day: utcDay(),
      eventType: input.eventType,
      productId: input.productId,
      status: "SUCCESS",
    },
  }).then(() => true).catch(() => false);
}
