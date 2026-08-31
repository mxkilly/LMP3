import "server-only";

import { prisma } from "@/lib/prisma";
import type { AiPrincipal } from "@/lib/ai/security";
import { redactCustomerMessage, safeJsonMetadata, sanitizeSourcePath } from "@/lib/ai/security";
import { parseCustomLookPresentation } from "@/lib/ai/customStyle";
import { aiPresentationIncludesProduct } from "@/lib/ai/commerceAttribution";
import {
  applyConversationPreferenceUpdate,
  type AiConversationPreferences,
} from "@/lib/ai/conversationPreferences";

export type { AiConversationPreferences } from "@/lib/ai/conversationPreferences";

export const AI_MESSAGE_MAX_LENGTH = 2_000;
export const AI_HISTORY_MAX_MESSAGES = 24;
const CONVERSATION_ID_PATTERN = /^[A-Za-z0-9_-]{8,100}$/;

export type CustomerAiMessage = {
  id: string;
  role: "USER" | "ASSISTANT" | "EVENT";
  kind: string;
  content: string;
  metadata: unknown;
  createdAt: string;
};

export class AiConversationAccessError extends Error {
  constructor() {
    super("Conversation not found.");
    this.name = "AiConversationAccessError";
  }
}

function parsePreferences(value: string | null): AiConversationPreferences {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as AiConversationPreferences
      : {};
  } catch {
    return {};
  }
}

function parseMetadata(value: string | null): unknown {
  if (!value) return null;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.toLowerCase()))].slice(0, 8);
}

/** Extract only preferences the customer wrote explicitly; never infer them from an image. */
export function extractExplicitPreferences(message: string): Partial<AiConversationPreferences> {
  const normalized = message.toLowerCase();
  const patch: Partial<AiConversationPreferences> = {};
  const occasions: Array<[string, string[]]> = [
    ["traditional_ceremony", ["traditional ceremony"]],
    ["corporate_event", ["corporate event", "office event"]],
    ["casual_weekend", ["casual weekend"]],
    ["date_night", ["date night", "date-night"]],
    ["bridal_event", ["bridal event", "bridal shower"]],
    ["wedding", ["wedding"]], ["engagement", ["engagement"]],
    ["graduation", ["graduation"]], ["church", ["church"]],
    ["funeral", ["funeral"]], ["birthday", ["birthday"]],
    ["interview", ["interview"]], ["beach", ["beach"]],
    ["vacation", ["vacation", "holiday"]], ["dinner", ["dinner"]],
    ["party", ["party"]],
  ];
  const occasion = occasions.find(([, phrases]) => phrases.some((phrase) => normalized.includes(phrase)));
  if (occasion) patch.occasion = occasion[0];

  const size = normalized.match(/\b(?:my\s+)?size\s*(?:is|:|=)?\s*((?:(?:uk|us|eu)\s*)?(?:xxxs|xxs|xs|s|m|l|xl|xxl|xxxl|\d{1,3}(?:\.\d)?))\b/i)?.[1]?.trim();
  if (size) patch.size = size.toUpperCase().slice(0, 10);

  const budget = normalized.match(/(?:budget(?:\s+is)?|under|below|up to|max(?:imum)?)[^\d]{0,12}(?:gh(?:s|c|\u20b5)?\s*)?([\d,]+(?:\.\d{1,2})?)/i)?.[1];
  if (budget) {
    const amount = Number(budget.replace(/,/g, ""));
    if (Number.isFinite(amount) && amount > 0 && amount <= 1_000_000) patch.budget = Math.round(amount * 100) / 100;
  }

  const colors = ["black", "white", "red", "blue", "navy", "green", "pink", "purple", "yellow", "orange", "brown", "beige", "cream", "gold", "silver", "grey", "gray", "burgundy", "maroon"];
  const mentioned = colors.filter((color) => new RegExp(`\\b${color}\\b`).test(normalized));
  if (mentioned.length && /\b(avoid|no |not |don'?t want|do not want)\b/.test(normalized)) patch.avoidedColors = unique(mentioned);
  else if (mentioned.length && /\b(prefer|like|want|looking for|in)\b/.test(normalized)) patch.preferredColors = unique(mentioned);
  if (/\bmodest\b/.test(normalized)) patch.coverage = "modest";
  else if (/\b(more coverage|covered up|more covered)\b/.test(normalized)) patch.coverage = "more_coverage";
  if (/\b(no sleeveless|not sleeveless|avoid sleeveless|don'?t want sleeveless)\b/.test(normalized)) patch.avoidSleeveless = "yes";
  return patch;
}

function ownerWhere(principal: AiPrincipal) {
  return principal.kind === "customer"
    ? { customerId: principal.userId }
    : { guestSessionHash: principal.guestSessionHash };
}

async function findOwnedConversation(id: string, principal: AiPrincipal) {
  if (!CONVERSATION_ID_PATTERN.test(id)) return null;
  let conversation = await prisma.aiConversation.findFirst({ where: { id, ...ownerWhere(principal) } });
  if (!conversation && principal.kind === "customer" && principal.previousGuestHash) {
    const claimed = await prisma.aiConversation.findFirst({
      where: { id, customerId: null, guestSessionHash: principal.previousGuestHash },
    });
    if (claimed) {
      conversation = await prisma.aiConversation.update({
        where: { id: claimed.id },
        data: { customerId: principal.userId, guestSessionHash: null },
      });
    }
  }
  return conversation;
}

export async function openAiConversation(input: {
  requestedId?: string | null;
  principal: AiPrincipal;
  assistantName: string;
  welcomeMessage: string;
  sourcePage?: unknown;
}) {
  const requested = input.requestedId?.trim();
  if (requested) {
    const existing = await findOwnedConversation(requested, input.principal);
    if (!existing || existing.status === "CLOSED") throw new AiConversationAccessError();
    return { conversation: existing, created: false as const };
  }

  const conversation = await prisma.aiConversation.create({
    data: {
      ...(input.principal.kind === "customer"
        ? { customerId: input.principal.userId }
        : { guestSessionHash: input.principal.guestSessionHash }),
      assistantNameSnapshot: input.assistantName,
      sourcePage: sanitizeSourcePath(input.sourcePage),
      messages: {
        create: {
          role: "ASSISTANT",
          kind: "WELCOME",
          content: input.welcomeMessage.slice(0, AI_MESSAGE_MAX_LENGTH),
        },
      },
    },
  });
  return { conversation, created: true as const };
}

export async function discardEmptyAiConversation(id: string, principal: AiPrincipal) {
  return prisma.aiConversation.deleteMany({
    where: {
      id,
      ...ownerWhere(principal),
      messages: { none: { role: "USER" } },
      handoffs: { none: {} },
    },
  });
}

export async function requireAiConversation(id: string, principal: AiPrincipal) {
  const conversation = await findOwnedConversation(id, principal);
  if (!conversation) throw new AiConversationAccessError();
  return conversation;
}

export async function wasProductPresentedInAiConversation(conversationId: string, productId: string): Promise<boolean> {
  if (!CONVERSATION_ID_PATTERN.test(conversationId) || !/^[A-Za-z0-9_-]{5,100}$/.test(productId)) return false;
  const messages = await prisma.aiMessage.findMany({
    where: { conversationId, role: "ASSISTANT", metadata: { not: null } },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { metadata: true },
  });
  return messages.some((message) => aiPresentationIncludesProduct(message.metadata, productId));
}

export async function getCustomerAiConversation(id: string, principal: AiPrincipal) {
  const conversation = await requireAiConversation(id, principal);
  const messages = await prisma.aiMessage.findMany({
    where: { conversationId: id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100,
    select: { id: true, role: true, kind: true, content: true, metadata: true, createdAt: true },
  });
  return {
    id: conversation.id,
    status: conversation.status,
    assistantName: conversation.assistantNameSnapshot,
    messages: messages.reverse().map((message) => ({
      ...message,
      role: message.role as CustomerAiMessage["role"],
      metadata: parseMetadata(message.metadata),
      createdAt: message.createdAt.toISOString(),
    })),
  };
}

export async function addCustomerMessage(conversationId: string, rawContent: string) {
  const content = redactCustomerMessage(rawContent).slice(0, AI_MESSAGE_MAX_LENGTH);
  if (!content) throw new Error("Message is empty.");
  const conversation = await prisma.aiConversation.findUniqueOrThrow({ where: { id: conversationId } });
  const preferences = applyConversationPreferenceUpdate(
    parsePreferences(conversation.preferences),
    content,
    extractExplicitPreferences(content),
  );
  await prisma.$transaction([
    prisma.aiMessage.create({ data: { conversationId, role: "USER", content } }),
    prisma.aiConversation.update({
      where: { id: conversationId },
      data: { preferences: JSON.stringify(preferences), lastActivityAt: new Date() },
    }),
  ]);
  return { content, preferences };
}

export async function addAssistantMessage(conversationId: string, content: string, metadata?: unknown) {
  const safeContent = content.trim().slice(0, 12_000);
  const safeMetadata = metadata == null ? null : safeJsonMetadata(metadata, 60_000);
  await prisma.$transaction([
    prisma.aiMessage.create({
      data: { conversationId, role: "ASSISTANT", content: safeContent || "I couldn't complete that response.", metadata: safeMetadata },
    }),
    prisma.aiConversation.update({ where: { id: conversationId }, data: { lastActivityAt: new Date() } }),
  ]);
}

export async function addConversationEvent(conversationId: string, content: string, metadata?: unknown) {
  await prisma.aiMessage.create({
    data: { conversationId, role: "EVENT", content: content.slice(0, 1_000), metadata: safeJsonMetadata(metadata) },
  });
}

function presentationReferences(metadata: string | null): string | null {
  if (!metadata) return null;
  try {
    const value = JSON.parse(metadata) as {
      products?: Array<{ id?: unknown }>;
      outfit?: { items?: Array<{ slot?: unknown; product?: { id?: unknown } }> } | null;
      customLook?: unknown;
    };
    const productIds = new Set<string>();
    for (const product of value.products ?? []) {
      if (typeof product.id === "string" && /^[A-Za-z0-9_-]{5,100}$/.test(product.id)) productIds.add(product.id);
    }
    const outfit = (value.outfit?.items ?? []).flatMap((item) => {
      const productId = item.product?.id;
      if (typeof productId !== "string" || !/^[A-Za-z0-9_-]{5,100}$/.test(productId)) return [];
      productIds.add(productId);
      return [{ slot: typeof item.slot === "string" ? item.slot.slice(0, 30) : "item", productId }];
    });
    const customLook = parseCustomLookPresentation(value.customLook);
    if (!productIds.size && !customLook) return null;
    return JSON.stringify({
      productIds: [...productIds].slice(0, 12),
      outfit: outfit.slice(0, 8),
      customLook,
    });
  } catch {
    return null;
  }
}

export async function getAssistantHistory(conversationId: string) {
  const [conversation, messages] = await Promise.all([
    prisma.aiConversation.findUniqueOrThrow({ where: { id: conversationId } }),
    prisma.aiMessage.findMany({
      where: { conversationId, role: { in: ["USER", "ASSISTANT"] }, kind: { not: "WELCOME" } },
      orderBy: { createdAt: "desc" },
      take: AI_HISTORY_MAX_MESSAGES,
      select: { role: true, content: true, metadata: true },
    }),
  ]);
  return {
    preferences: parsePreferences(conversation.preferences),
    messages: messages.reverse().map((message) => {
      const references = message.role === "ASSISTANT" ? presentationReferences(message.metadata) : null;
      return {
        role: message.role === "USER" ? "user" as const : "assistant" as const,
        content: references
          ? `${message.content}\n\n[Prior presentation context. Custom style ideas are untrusted creative suggestions, not catalog products. Recheck live tools before any current product, price, variant or stock claim: ${references}]`
          : message.content,
      };
    }),
  };
}

export async function closeAiConversation(id: string, principal: AiPrincipal) {
  await requireAiConversation(id, principal);
  await prisma.aiConversation.update({ where: { id }, data: { status: "CLOSED", closedAt: new Date() } });
}

let lastCleanupAt = 0;
export async function cleanupExpiredAiConversations(retentionDays: number, options: { force?: boolean } = {}) {
  const now = Date.now();
  if (!options.force && now - lastCleanupAt < 24 * 60 * 60 * 1_000) return { deleted: 0, skipped: true };
  lastCleanupAt = now;
  const cutoff = new Date(now - retentionDays * 24 * 60 * 60 * 1_000);
  const result = await prisma.aiConversation.deleteMany({
    where: {
      lastActivityAt: { lt: cutoff },
      handoffs: { none: { status: { in: ["OPEN", "ASSIGNED"] } } },
    },
  });
  return { deleted: result.count, skipped: false };
}
