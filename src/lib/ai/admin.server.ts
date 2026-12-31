import "server-only";

import type { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { isWhatsAppConfigured } from "@/lib/whatsappProtocol";
import { getAiRuntimeSettings, getSelectedAiModel, isAiHandoffRetryWorkerConfigured, isSelectedAiProviderConfigured } from "@/lib/ai/settings.server";
import { parseAiAdminMessagePresentation } from "@/lib/ai/adminPresentation";
import { buildAiCommerceFunnel } from "@/lib/ai/analytics";

export const AI_CONVERSATION_STATUSES = ["OPEN", "HANDOFF", "CLOSED"] as const;
export const AI_HANDOFF_STATUSES = ["OPEN", "ASSIGNED", "RESOLVED"] as const;

export type AiConversationStatus = (typeof AI_CONVERSATION_STATUSES)[number];
export type AiHandoffStatus = (typeof AI_HANDOFF_STATUSES)[number];

const LIST_PAGE_SIZE = 20;

async function requireAiAdminPageAccess(): Promise<void> {
  const auth = await requireAdmin();
  if (!auth.ok) redirect("/admin/login?next=%2Fadmin%2Fai-assistant");
}

function clampPage(page: number): number {
  return Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1;
}

export async function getAiAdminOverview() {
  await requireAiAdminPageAccess();
  const now = new Date();
  const startOfTodayInAccra = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const [
    runtime,
    totalConversations,
    openConversations,
    handoffConversations,
    openHandoffs,
    assignedHandoffs,
    requestsToday,
    failedRequestsToday,
    tokenUsageToday,
    recentConversations,
    recentHandoffs,
  ] = await Promise.all([
    getAiRuntimeSettings(),
    prisma.aiConversation.count(),
    prisma.aiConversation.count({ where: { status: "OPEN" } }),
    prisma.aiConversation.count({ where: { status: "HANDOFF" } }),
    prisma.aiHandoff.count({ where: { status: "OPEN" } }),
    prisma.aiHandoff.count({ where: { status: "ASSIGNED" } }),
    prisma.aiUsage.count({ where: { eventType: "RESPONSE", createdAt: { gte: startOfTodayInAccra } } }),
    prisma.aiUsage.count({
      where: {
        eventType: "RESPONSE",
        status: { not: "SUCCESS" },
        createdAt: { gte: startOfTodayInAccra },
      },
    }),
    prisma.aiUsage.aggregate({
      where: { eventType: "RESPONSE", createdAt: { gte: startOfTodayInAccra } },
      _sum: { totalTokens: true },
    }),
    prisma.aiConversation.findMany({
      orderBy: { lastActivityAt: "desc" },
      take: 5,
      select: {
        id: true,
        status: true,
        assistantNameSnapshot: true,
        source: true,
        sourcePage: true,
        lastActivityAt: true,
        customer: { select: { name: true, email: true } },
        _count: { select: { messages: true, handoffs: true } },
      },
    }),
    prisma.aiHandoff.findMany({
      where: { status: { in: ["OPEN", "ASSIGNED"] } },
      orderBy: { requestedAt: "desc" },
      take: 5,
      select: {
        id: true,
        status: true,
        topic: true,
        reason: true,
        contactName: true,
        requestedAt: true,
        assignedTo: { select: { name: true } },
        conversation: {
          select: {
            id: true,
            customer: { select: { name: true, email: true } },
          },
        },
      },
    }),
  ]);

  return {
    runtime,
    providerConfigured: isSelectedAiProviderConfigured(runtime.input.chatProvider),
    model: getSelectedAiModel(runtime.input.chatProvider),
    whatsappConfigured: isWhatsAppConfigured(),
    handoffTemplateConfigured: Boolean(process.env.WHATSAPP_AI_HANDOFF_TEMPLATE_NAME?.trim()),
    handoffRetryWorkerConfigured: isAiHandoffRetryWorkerConfigured(),
    retentionCleanupConfigured: (process.env.CRON_SECRET?.trim().length ?? 0) >= 32,
    rateLimitBackend: process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
      ? "Upstash Redis"
      : "Per-instance memory fallback",
    totalConversations,
    openConversations,
    handoffConversations,
    openHandoffs,
    assignedHandoffs,
    requestsToday,
    failedRequestsToday,
    tokensToday: tokenUsageToday._sum.totalTokens ?? 0,
    recentConversations,
    recentHandoffs,
  };
}

export async function listAiConversations(input: {
  page?: number;
  status?: AiConversationStatus;
  search?: string;
}) {
  await requireAiAdminPageAccess();
  const page = clampPage(input.page ?? 1);
  const search = input.search?.trim().slice(0, 120) ?? "";
  const where: Prisma.AiConversationWhereInput = {
    ...(input.status ? { status: input.status } : {}),
    ...(search
      ? {
          OR: [
            { id: { contains: search } },
            { sourcePage: { contains: search } },
            { customer: { is: { name: { contains: search } } } },
            { customer: { is: { email: { contains: search } } } },
          ],
        }
      : {}),
  };

  const [conversations, total] = await Promise.all([
    prisma.aiConversation.findMany({
      where,
      orderBy: { lastActivityAt: "desc" },
      skip: (page - 1) * LIST_PAGE_SIZE,
      take: LIST_PAGE_SIZE,
      select: {
        id: true,
        status: true,
        source: true,
        sourcePage: true,
        assistantNameSnapshot: true,
        startedAt: true,
        lastActivityAt: true,
        customer: { select: { id: true, name: true, email: true } },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { role: true, content: true, createdAt: true },
        },
        _count: { select: { messages: true, handoffs: true } },
      },
    }),
    prisma.aiConversation.count({ where }),
  ]);

  return {
    conversations,
    total,
    page,
    pageSize: LIST_PAGE_SIZE,
    totalPages: Math.max(1, Math.ceil(total / LIST_PAGE_SIZE)),
  };
}

export async function getAiConversationDetail(id: string) {
  await requireAiAdminPageAccess();
  const conversation = await prisma.aiConversation.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      source: true,
      sourcePage: true,
      assistantNameSnapshot: true,
      startedAt: true,
      lastActivityAt: true,
      closedAt: true,
      customer: { select: { id: true, name: true, email: true, phone: true } },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 200,
        select: { id: true, role: true, kind: true, content: true, metadata: true, createdAt: true },
      },
      handoffs: {
        orderBy: { requestedAt: "desc" },
        select: {
          id: true,
          status: true,
          topic: true,
          reason: true,
          requestedAt: true,
          resolvedAt: true,
          assignedTo: { select: { name: true } },
        },
      },
      _count: { select: { messages: true, handoffs: true, usage: true } },
    },
  });

  if (!conversation) return null;

  const usage = await prisma.aiUsage.aggregate({
    where: { conversationId: id, eventType: "RESPONSE" },
    _sum: { totalTokens: true, toolCallCount: true, recommendationCount: true, imageCount: true },
    _avg: { latencyMs: true },
  });

  return {
    ...conversation,
    messages: [...conversation.messages].reverse().map(({ metadata, ...message }) => ({
      ...message,
      presentation: parseAiAdminMessagePresentation(metadata),
    })),
    usage: { ...usage, _count: { _all: conversation._count.usage } },
  };
}

export async function listAiHandoffs(input: {
  page?: number;
  status?: AiHandoffStatus;
  search?: string;
}) {
  await requireAiAdminPageAccess();
  const page = clampPage(input.page ?? 1);
  const search = input.search?.trim().slice(0, 120) ?? "";
  const where: Prisma.AiHandoffWhereInput = {
    ...(input.status ? { status: input.status } : {}),
    ...(search
      ? {
          OR: [
            { id: { contains: search } },
            { topic: { contains: search } },
            { reason: { contains: search } },
            { summary: { contains: search } },
            { contactName: { contains: search } },
            { contactEmail: { contains: search } },
            { contactPhone: { contains: search } },
          ],
        }
      : {}),
  };

  const [handoffs, total] = await Promise.all([
    prisma.aiHandoff.findMany({
      where,
      orderBy: { requestedAt: "desc" },
      skip: (page - 1) * LIST_PAGE_SIZE,
      take: LIST_PAGE_SIZE,
      select: {
        id: true,
        status: true,
        topic: true,
        reason: true,
        summary: true,
        contactName: true,
        contactEmail: true,
        contactPhone: true,
        requestedAt: true,
        assignedAt: true,
        resolvedAt: true,
        assignedTo: { select: { id: true, name: true } },
        order: { select: { id: true, orderNumber: true } },
        conversation: {
          select: {
            id: true,
            customer: { select: { id: true, name: true, email: true } },
          },
        },
      },
    }),
    prisma.aiHandoff.count({ where }),
  ]);

  return {
    handoffs,
    total,
    page,
    pageSize: LIST_PAGE_SIZE,
    totalPages: Math.max(1, Math.ceil(total / LIST_PAGE_SIZE)),
  };
}

function parseProductIds(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === "string" && item.length > 0).slice(0, 20);
    }
  } catch {
    // Older records may use a comma-delimited representation.
  }
  return value.split(",").map((item) => item.trim()).filter(Boolean).slice(0, 20);
}

export async function getAiHandoffDetail(id: string) {
  await requireAiAdminPageAccess();
  const handoff = await prisma.aiHandoff.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      topic: true,
      reason: true,
      summary: true,
      contactName: true,
      contactEmail: true,
      contactPhone: true,
      productIds: true,
      requestedAt: true,
      assignedAt: true,
      resolvedAt: true,
      createdAt: true,
      updatedAt: true,
      assignedTo: { select: { id: true, name: true, email: true } },
      order: {
        select: { id: true, orderNumber: true, status: true, paymentStatus: true, total: true },
      },
      conversation: {
        select: {
          id: true,
          status: true,
          sourcePage: true,
          customer: { select: { id: true, name: true, email: true, phone: true } },
          messages: {
            orderBy: { createdAt: "desc" },
            take: 100,
            select: { id: true, role: true, kind: true, content: true, metadata: true, createdAt: true },
          },
        },
      },
      whatsappDispatches: {
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          event: true,
          status: true,
          attempts: true,
          errorCode: true,
          sentAt: true,
          createdAt: true,
        },
      },
    },
  });

  if (!handoff) return null;

  const productIds = parseProductIds(handoff.productIds);
  const products = productIds.length
    ? await prisma.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true, name: true, slug: true },
      })
    : [];

  return {
    ...handoff,
    products,
    conversation: {
      ...handoff.conversation,
      messages: [...handoff.conversation.messages].reverse().map(({ metadata, ...message }) => ({
        ...message,
        presentation: parseAiAdminMessagePresentation(metadata),
      })),
    },
  };
}

export async function getAiAnalytics(days: 7 | 30 | 90) {
  await requireAiAdminPageAccess();
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1_000);
  const usageWhere: Prisma.AiUsageWhereInput = { createdAt: { gte: since } };
  const responseWhere: Prisma.AiUsageWhereInput = { ...usageWhere, eventType: "RESPONSE" };

  const [
    totals,
    daily,
    byEvent,
    byStatus,
    byIntent,
    conversationsStarted,
    conversationsClosed,
    handoffsRequested,
    handoffsResolved,
    productEvents,
    funnelEvents,
    recommendedConversationRows,
    assistedOrders,
  ] = await Promise.all([
    prisma.aiUsage.aggregate({
      where: responseWhere,
      _count: { _all: true },
      _sum: {
        inputTokens: true,
        outputTokens: true,
        totalTokens: true,
        toolCallCount: true,
        imageCount: true,
        recommendationCount: true,
      },
      _avg: { latencyMs: true },
    }),
    prisma.aiUsage.groupBy({
      by: ["day"],
      where: responseWhere,
      orderBy: { day: "asc" },
      _count: { _all: true },
      _sum: { totalTokens: true, recommendationCount: true },
      _avg: { latencyMs: true },
    }),
    prisma.aiUsage.groupBy({ by: ["eventType"], where: usageWhere, _count: { _all: true } }),
    prisma.aiUsage.groupBy({ by: ["status"], where: responseWhere, _count: { _all: true } }),
    prisma.aiUsage.groupBy({
      by: ["intent"],
      where: { ...responseWhere, intent: { not: null } },
      _count: { _all: true },
    }),
    prisma.aiConversation.count({ where: { startedAt: { gte: since } } }),
    prisma.aiConversation.count({ where: { closedAt: { gte: since } } }),
    prisma.aiHandoff.count({ where: { requestedAt: { gte: since } } }),
    prisma.aiHandoff.count({ where: { resolvedAt: { gte: since } } }),
    prisma.aiUsage.findMany({
      where: {
        ...usageWhere,
        productId: { not: null },
        eventType: { in: ["PRODUCT_CLICK", "ADD_TO_BAG"] },
      },
      select: { productId: true, eventType: true },
    }),
    prisma.aiUsage.findMany({
      where: {
        ...usageWhere,
        eventType: { in: ["PRODUCT_CLICK", "ADD_TO_BAG", "CHECKOUT_STARTED", "ORDER_COMPLETED"] },
      },
      select: { conversationId: true, eventType: true },
      distinct: ["conversationId", "eventType"],
    }),
    prisma.aiUsage.findMany({
      where: { ...responseWhere, recommendationCount: { gt: 0 } },
      select: { conversationId: true },
      distinct: ["conversationId"],
    }),
    prisma.order.count({
      where: { createdAt: { gte: since }, aiAssistedAt: { not: null } },
    }),
  ]);

  const productCounts = new Map<string, { clicks: number; adds: number }>();
  for (const event of productEvents) {
    if (!event.productId) continue;
    const current = productCounts.get(event.productId) ?? { clicks: 0, adds: 0 };
    if (event.eventType === "ADD_TO_BAG") current.adds += 1;
    else current.clicks += 1;
    productCounts.set(event.productId, current);
  }
  const topProductIds = [...productCounts.entries()]
    .sort(([, left], [, right]) => (right.adds * 3 + right.clicks) - (left.adds * 3 + left.clicks))
    .slice(0, 8)
    .map(([id]) => id);
  const productRows = topProductIds.length
    ? await prisma.product.findMany({
        where: { id: { in: topProductIds } },
        select: { id: true, name: true, slug: true },
      })
    : [];
  const productsById = new Map(productRows.map((product) => [product.id, product]));
  const topProducts = topProductIds.flatMap((id) => {
    const product = productsById.get(id);
    const counts = productCounts.get(id);
    return product && counts ? [{ ...product, ...counts }] : [];
  });

  const conversationCount = (eventType: string) => funnelEvents
    .filter((event) => event.eventType === eventType)
    .length;
  const funnel = buildAiCommerceFunnel({
    recommendedConversations: recommendedConversationRows.length,
    clickedConversations: conversationCount("PRODUCT_CLICK"),
    addToBagConversations: conversationCount("ADD_TO_BAG"),
    checkoutConversations: conversationCount("CHECKOUT_STARTED"),
    completedOrderConversations: conversationCount("ORDER_COMPLETED"),
    assistedOrders,
  });

  return {
    days,
    since,
    totals,
    daily,
    byEvent: [...byEvent].sort((left, right) => right._count._all - left._count._all),
    byStatus: [...byStatus].sort((left, right) => right._count._all - left._count._all),
    byIntent: [...byIntent].sort((left, right) => right._count._all - left._count._all).slice(0, 10),
    conversationsStarted,
    conversationsClosed,
    handoffsRequested,
    handoffsResolved,
    topProducts,
    funnel,
  };
}
