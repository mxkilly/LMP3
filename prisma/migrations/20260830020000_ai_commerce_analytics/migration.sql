-- Durable aggregate marker: it deliberately survives AI conversation retention.
-- Existing orders remain unassisted because both columns are nullable.
ALTER TABLE "Order"
  ADD COLUMN "aiAssistedAt" TIMESTAMP(3),
  ADD COLUMN "aiAttributionSource" TEXT;

ALTER TABLE "Order"
  ADD CONSTRAINT "Order_aiAttributionSource_allowed"
  CHECK (
    "aiAttributionSource" IS NULL OR
    "aiAttributionSource" IN ('AI_DIRECT_ADD', 'AI_PRODUCT_CLICK')
  );

-- Conversation-scoped funnel events continue to use the bounded AiUsage table.
-- The optional order link is diagnostic; the Order marker above is the durable aggregate.
ALTER TABLE "AiUsage" ADD COLUMN "orderId" TEXT;

ALTER TABLE "AiUsage" DROP CONSTRAINT "AiUsage_eventType_allowed";
ALTER TABLE "AiUsage"
  ADD CONSTRAINT "AiUsage_eventType_allowed"
  CHECK (
    "eventType" IN (
      'RESPONSE',
      'PRODUCT_CLICK',
      'ADD_TO_BAG',
      'CHECKOUT_STARTED',
      'ORDER_COMPLETED'
    )
  );

ALTER TABLE "AiUsage"
  ADD CONSTRAINT "AiUsage_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "Order"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Order_createdAt_aiAssistedAt_idx" ON "Order"("createdAt", "aiAssistedAt");
CREATE INDEX "AiUsage_orderId_eventType_day_idx" ON "AiUsage"("orderId", "eventType", "day");
