-- Durable, customer-scoped AI conversations and customer-visible messages.
CREATE TABLE "AiConversation" (
  "id" TEXT NOT NULL,
  "customerId" TEXT,
  "guestSessionHash" TEXT,
  "assistantNameSnapshot" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "source" TEXT NOT NULL DEFAULT 'STOREFRONT',
  "sourcePage" TEXT,
  "preferences" TEXT,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "closedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AiConversation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AiConversation_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "AiConversation_guestSessionHash_nonempty" CHECK ("guestSessionHash" IS NULL OR CHAR_LENGTH(BTRIM("guestSessionHash")) > 0),
  CONSTRAINT "AiConversation_status_allowed" CHECK ("status" IN ('OPEN', 'HANDOFF', 'CLOSED'))
);

CREATE INDEX "AiConversation_customerId_lastActivityAt_idx" ON "AiConversation"("customerId", "lastActivityAt");
CREATE INDEX "AiConversation_guestSessionHash_lastActivityAt_idx" ON "AiConversation"("guestSessionHash", "lastActivityAt");
CREATE INDEX "AiConversation_status_lastActivityAt_idx" ON "AiConversation"("status", "lastActivityAt");

CREATE TABLE "AiMessage" (
  "id" TEXT NOT NULL,
  "conversationId" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "kind" TEXT NOT NULL DEFAULT 'TEXT',
  "content" TEXT NOT NULL,
  "metadata" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AiMessage_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AiMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AiConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "AiMessage_role_allowed" CHECK ("role" IN ('USER', 'ASSISTANT', 'EVENT'))
);

CREATE INDEX "AiMessage_conversationId_createdAt_idx" ON "AiMessage"("conversationId", "createdAt");

-- Human handoffs retain only explicitly supplied contact snapshots and verified order links.
CREATE TABLE "AiHandoff" (
  "id" TEXT NOT NULL,
  "conversationId" TEXT NOT NULL,
  "orderId" TEXT,
  "assignedToId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "topic" TEXT,
  "reason" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "contactName" TEXT,
  "contactEmail" TEXT,
  "contactPhone" TEXT,
  "productIds" TEXT,
  "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "assignedAt" TIMESTAMP(3),
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AiHandoff_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AiHandoff_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AiConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "AiHandoff_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "AiHandoff_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "AiHandoff_status_allowed" CHECK ("status" IN ('OPEN', 'ASSIGNED', 'RESOLVED'))
);

CREATE INDEX "AiHandoff_conversationId_createdAt_idx" ON "AiHandoff"("conversationId", "createdAt");
CREATE INDEX "AiHandoff_status_createdAt_idx" ON "AiHandoff"("status", "createdAt");
CREATE INDEX "AiHandoff_assignedToId_status_idx" ON "AiHandoff"("assignedToId", "status");
CREATE INDEX "AiHandoff_orderId_idx" ON "AiHandoff"("orderId");

-- A conversation can have historical handoffs, but only one may remain actionable.
CREATE UNIQUE INDEX "AiHandoff_one_active_per_conversation_key"
  ON "AiHandoff"("conversationId")
  WHERE "status" IN ('OPEN', 'ASSIGNED');

-- Provider usage and bounded recommendation/conversion analytics contain no prompts or raw IPs.
CREATE TABLE "AiUsage" (
  "id" TEXT NOT NULL,
  "conversationId" TEXT NOT NULL,
  "requestKey" TEXT,
  "principalHash" TEXT NOT NULL,
  "day" TIMESTAMP(3) NOT NULL,
  "eventType" TEXT NOT NULL DEFAULT 'RESPONSE',
  "model" TEXT,
  "intent" TEXT,
  "productId" TEXT,
  "inputTokens" INTEGER NOT NULL DEFAULT 0,
  "outputTokens" INTEGER NOT NULL DEFAULT 0,
  "totalTokens" INTEGER NOT NULL DEFAULT 0,
  "toolCallCount" INTEGER NOT NULL DEFAULT 0,
  "imageCount" INTEGER NOT NULL DEFAULT 0,
  "recommendationCount" INTEGER NOT NULL DEFAULT 0,
  "latencyMs" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'SUCCESS',
  "errorCode" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AiUsage_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AiUsage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AiConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "AiUsage_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "AiUsage_principalHash_nonempty" CHECK (CHAR_LENGTH(BTRIM("principalHash")) > 0),
  CONSTRAINT "AiUsage_eventType_allowed" CHECK ("eventType" IN ('RESPONSE', 'PRODUCT_CLICK', 'ADD_TO_BAG')),
  CONSTRAINT "AiUsage_status_allowed" CHECK ("status" IN ('SUCCESS', 'FAILED', 'RATE_LIMITED', 'BLOCKED', 'TIMEOUT')),
  CONSTRAINT "AiUsage_counts_nonnegative" CHECK (
    "inputTokens" >= 0 AND
    "outputTokens" >= 0 AND
    "totalTokens" >= 0 AND
    "toolCallCount" >= 0 AND
    "imageCount" >= 0 AND
    "recommendationCount" >= 0 AND
    "latencyMs" >= 0
  )
);

CREATE UNIQUE INDEX "AiUsage_requestKey_key" ON "AiUsage"("requestKey");
CREATE INDEX "AiUsage_principalHash_day_idx" ON "AiUsage"("principalHash", "day");
CREATE INDEX "AiUsage_conversationId_createdAt_idx" ON "AiUsage"("conversationId", "createdAt");
CREATE INDEX "AiUsage_eventType_day_idx" ON "AiUsage"("eventType", "day");
CREATE INDEX "AiUsage_intent_day_idx" ON "AiUsage"("intent", "day");
CREATE INDEX "AiUsage_productId_eventType_day_idx" ON "AiUsage"("productId", "eventType", "day");

-- Keep Admin handoff alerts separate from customer order-status dispatches.
ALTER TABLE "WhatsAppDispatch" ADD COLUMN "aiHandoffId" TEXT;

ALTER TABLE "WhatsAppDispatch"
  ADD CONSTRAINT "WhatsAppDispatch_aiHandoffId_fkey"
  FOREIGN KEY ("aiHandoffId") REFERENCES "AiHandoff"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "WhatsAppDispatch_aiHandoffId_event_idx" ON "WhatsAppDispatch"("aiHandoffId", "event");
