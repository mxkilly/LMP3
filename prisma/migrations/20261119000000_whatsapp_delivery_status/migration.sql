-- Add monotonic Meta delivery-state tracking to existing WhatsApp dispatch rows.
-- All historical rows remain valid: nullable timestamps/status and a zero rank are safe defaults.
ALTER TABLE "WhatsAppDispatch"
  ADD COLUMN "deliveryStatus" TEXT,
  ADD COLUMN "deliveryStatusRank" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "deliveryStatusAt" TIMESTAMP(3),
  ADD COLUMN "deliveredAt" TIMESTAMP(3),
  ADD COLUMN "readAt" TIMESTAMP(3),
  ADD COLUMN "failedAt" TIMESTAMP(3);

-- Meta status callbacks identify the original durable dispatch by provider message ID.
CREATE INDEX "WhatsAppDispatch_providerMessageId_idx"
  ON "WhatsAppDispatch"("providerMessageId");
