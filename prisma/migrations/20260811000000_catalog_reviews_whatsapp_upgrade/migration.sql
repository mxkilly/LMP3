-- Preserve both the original product image and a processed background-removed result.
ALTER TABLE "ProductImage"
  ADD COLUMN "originalUrl" TEXT,
  ADD COLUMN "backgroundRemoved" BOOLEAN NOT NULL DEFAULT false;

-- Optional photographed/pattern swatches complement the existing solid colour value.
ALTER TABLE "ProductVariant"
  ADD COLUMN "swatchImageUrl" TEXT;

-- Review fit feedback and an aggregate helpful count remain additive for existing reviews.
ALTER TABLE "Review"
  ADD COLUMN "fit" TEXT,
  ADD COLUMN "helpfulCount" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "ReviewHelpfulVote" (
  "id" TEXT NOT NULL,
  "reviewId" TEXT NOT NULL,
  "voterHash" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ReviewHelpfulVote_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ReviewHelpfulVote_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "Review"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ReviewHelpfulVote_reviewId_voterHash_key" ON "ReviewHelpfulVote"("reviewId", "voterHash");
CREATE INDEX "ReviewHelpfulVote_reviewId_idx" ON "ReviewHelpfulVote"("reviewId");

-- One durable dispatch row per order event prevents duplicate WhatsApp sends and supports safe retries.
CREATE TABLE "WhatsAppDispatch" (
  "id" TEXT NOT NULL,
  "orderId" TEXT,
  "event" TEXT NOT NULL,
  "dedupeKey" TEXT NOT NULL,
  "recipient" TEXT NOT NULL,
  "templateName" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "providerMessageId" TEXT,
  "errorCode" TEXT,
  "errorMessage" TEXT,
  "processingAt" TIMESTAMP(3),
  "nextRetryAt" TIMESTAMP(3),
  "sentAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WhatsAppDispatch_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WhatsAppDispatch_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "WhatsAppDispatch_dedupeKey_key" ON "WhatsAppDispatch"("dedupeKey");
CREATE INDEX "WhatsAppDispatch_orderId_event_idx" ON "WhatsAppDispatch"("orderId", "event");
CREATE INDEX "WhatsAppDispatch_status_nextRetryAt_idx" ON "WhatsAppDispatch"("status", "nextRetryAt");
