-- Additive Paystack payment attempts, exact-variant reservations, temporary
-- coupon/gift-card claims, refund tracking, webhook deduplication, and email outbox.
-- Historical orders are deliberately left nullable and are not backfilled.

ALTER TABLE "Order" ADD COLUMN "checkoutIdempotencyKey" TEXT;
ALTER TABLE "Order" ADD COLUMN "checkoutFingerprint" TEXT;
ALTER TABLE "Order" ADD COLUMN "paymentConfirmedAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "Order_checkoutIdempotencyKey_key" ON "Order"("checkoutIdempotencyKey");

CREATE TABLE "InventoryReservation" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3),
  "releasedAt" TIMESTAMP(3),
  "releaseReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "InventoryReservation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "InventoryReservation_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "InventoryReservation_status_expiresAt_idx" ON "InventoryReservation"("status", "expiresAt");
CREATE INDEX "InventoryReservation_orderId_status_idx" ON "InventoryReservation"("orderId", "status");
CREATE UNIQUE INDEX "InventoryReservation_one_active_per_order_key"
  ON "InventoryReservation"("orderId") WHERE "status" = 'ACTIVE';

CREATE TABLE "InventoryReservationItem" (
  "id" TEXT NOT NULL,
  "reservationId" TEXT NOT NULL,
  "variantId" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL,
  CONSTRAINT "InventoryReservationItem_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "InventoryReservationItem_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "InventoryReservation"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "InventoryReservationItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "InventoryReservationItem_reservationId_variantId_key" ON "InventoryReservationItem"("reservationId", "variantId");
CREATE INDEX "InventoryReservationItem_variantId_idx" ON "InventoryReservationItem"("variantId");

CREATE TABLE "PaymentAttempt" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "reservationId" TEXT,
  "provider" TEXT NOT NULL DEFAULT 'PAYSTACK',
  "reference" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'CREATED',
  "expectedAmountMinor" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'GHS',
  "providerTransactionId" TEXT,
  "channel" TEXT,
  "authorizationUrl" TEXT,
  "accessCode" TEXT,
  "gatewayMessage" TEXT,
  "initializedAt" TIMESTAMP(3),
  "initializationStartedAt" TIMESTAMP(3),
  "initializationLeaseUntil" TIMESTAMP(3),
  "verifiedAt" TIMESTAMP(3),
  "paidAt" TIMESTAMP(3),
  "failedAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PaymentAttempt_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PaymentAttempt_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "PaymentAttempt_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "InventoryReservation"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PaymentAttempt_reference_key" ON "PaymentAttempt"("reference");
CREATE UNIQUE INDEX "PaymentAttempt_providerTransactionId_key" ON "PaymentAttempt"("providerTransactionId");
CREATE UNIQUE INDEX "PaymentAttempt_orderId_idempotencyKey_key" ON "PaymentAttempt"("orderId", "idempotencyKey");
CREATE INDEX "PaymentAttempt_orderId_status_idx" ON "PaymentAttempt"("orderId", "status");
CREATE INDEX "PaymentAttempt_status_expiresAt_idx" ON "PaymentAttempt"("status", "expiresAt");

CREATE TABLE "PaymentWebhookEvent" (
  "id" TEXT NOT NULL,
  "provider" TEXT NOT NULL DEFAULT 'PAYSTACK',
  "eventType" TEXT NOT NULL,
  "eventKey" TEXT NOT NULL,
  "reference" TEXT,
  "paymentAttemptId" TEXT,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processingAt" TIMESTAMP(3),
  "processedAt" TIMESTAMP(3),
  "processingResult" TEXT,
  "error" TEXT,
  CONSTRAINT "PaymentWebhookEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PaymentWebhookEvent_paymentAttemptId_fkey" FOREIGN KEY ("paymentAttemptId") REFERENCES "PaymentAttempt"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PaymentWebhookEvent_provider_eventKey_key" ON "PaymentWebhookEvent"("provider", "eventKey");
CREATE INDEX "PaymentWebhookEvent_reference_idx" ON "PaymentWebhookEvent"("reference");
CREATE INDEX "PaymentWebhookEvent_paymentAttemptId_idx" ON "PaymentWebhookEvent"("paymentAttemptId");

CREATE TABLE "CouponClaim" (
  "id" TEXT NOT NULL,
  "couponId" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "reservationId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'RESERVED',
  "discountAmount" DECIMAL(12,2) NOT NULL,
  "reservedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "consumedAt" TIMESTAMP(3),
  "releasedAt" TIMESTAMP(3),
  CONSTRAINT "CouponClaim_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CouponClaim_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "Coupon"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "CouponClaim_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "CouponClaim_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "InventoryReservation"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CouponClaim_reservationId_couponId_key" ON "CouponClaim"("reservationId", "couponId");
CREATE INDEX "CouponClaim_orderId_status_idx" ON "CouponClaim"("orderId", "status");
CREATE INDEX "CouponClaim_couponId_status_idx" ON "CouponClaim"("couponId", "status");

CREATE TABLE "GiftCardClaim" (
  "id" TEXT NOT NULL,
  "giftCardId" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "reservationId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'RESERVED',
  "amount" DECIMAL(12,2) NOT NULL,
  "reservedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "consumedAt" TIMESTAMP(3),
  "releasedAt" TIMESTAMP(3),
  CONSTRAINT "GiftCardClaim_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "GiftCardClaim_giftCardId_fkey" FOREIGN KEY ("giftCardId") REFERENCES "GiftCard"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "GiftCardClaim_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "GiftCardClaim_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "InventoryReservation"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "GiftCardClaim_reservationId_giftCardId_key" ON "GiftCardClaim"("reservationId", "giftCardId");
CREATE INDEX "GiftCardClaim_orderId_status_idx" ON "GiftCardClaim"("orderId", "status");
CREATE INDEX "GiftCardClaim_giftCardId_status_idx" ON "GiftCardClaim"("giftCardId", "status");

CREATE TABLE "PaymentRefund" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "paymentAttemptId" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "providerRefundId" TEXT,
  "amountMinor" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'GHS',
  "status" TEXT NOT NULL DEFAULT 'REQUESTED',
  "reason" TEXT,
  "processedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PaymentRefund_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PaymentRefund_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "PaymentRefund_paymentAttemptId_fkey" FOREIGN KEY ("paymentAttemptId") REFERENCES "PaymentAttempt"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PaymentRefund_idempotencyKey_key" ON "PaymentRefund"("idempotencyKey");
CREATE UNIQUE INDEX "PaymentRefund_providerRefundId_key" ON "PaymentRefund"("providerRefundId");
CREATE INDEX "PaymentRefund_orderId_status_idx" ON "PaymentRefund"("orderId", "status");
CREATE INDEX "PaymentRefund_paymentAttemptId_status_idx" ON "PaymentRefund"("paymentAttemptId", "status");

CREATE TABLE "OutboxEvent" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "dedupeKey" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMP(3),
  "processingAt" TIMESTAMP(3),
  "sentAt" TIMESTAMP(3),
  "lastError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OutboxEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "OutboxEvent_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "OutboxEvent_dedupeKey_key" ON "OutboxEvent"("dedupeKey");
CREATE INDEX "OutboxEvent_status_nextAttemptAt_idx" ON "OutboxEvent"("status", "nextAttemptAt");
CREATE INDEX "OutboxEvent_orderId_type_idx" ON "OutboxEvent"("orderId", "type");

ALTER TABLE "Order" DROP CONSTRAINT IF EXISTS "Order_paymentStatus_allowed";
ALTER TABLE "Order" ADD CONSTRAINT "Order_paymentStatus_allowed"
  CHECK ("paymentStatus" IN ('PENDING','PAID','FAILED','REFUND_PENDING','REFUNDED','REVERSED')) NOT VALID;

ALTER TABLE "InventoryReservation" ADD CONSTRAINT "InventoryReservation_status_allowed"
  CHECK ("status" IN ('ACTIVE','CONSUMED','RELEASED','EXPIRED')) NOT VALID;
ALTER TABLE "InventoryReservationItem" ADD CONSTRAINT "InventoryReservationItem_quantity_positive"
  CHECK ("quantity" > 0) NOT VALID;
ALTER TABLE "PaymentAttempt" ADD CONSTRAINT "PaymentAttempt_status_allowed"
  CHECK ("status" IN ('CREATED','INITIALIZING','PENDING','ONGOING','PROCESSING','QUEUED','SUCCESS','FAILED','ABANDONED','EXPIRED','REVERSED')) NOT VALID;
ALTER TABLE "PaymentAttempt" ADD CONSTRAINT "PaymentAttempt_amount_currency_valid"
  CHECK ("expectedAmountMinor" > 0 AND "currency" = 'GHS') NOT VALID;
ALTER TABLE "CouponClaim" ADD CONSTRAINT "CouponClaim_status_allowed"
  CHECK ("status" IN ('RESERVED','CONSUMED','RELEASED')) NOT VALID;
ALTER TABLE "CouponClaim" ADD CONSTRAINT "CouponClaim_amount_nonnegative"
  CHECK ("discountAmount" >= 0) NOT VALID;
ALTER TABLE "GiftCardClaim" ADD CONSTRAINT "GiftCardClaim_status_allowed"
  CHECK ("status" IN ('RESERVED','CONSUMED','RELEASED')) NOT VALID;
ALTER TABLE "GiftCardClaim" ADD CONSTRAINT "GiftCardClaim_amount_positive"
  CHECK ("amount" > 0) NOT VALID;
ALTER TABLE "PaymentRefund" ADD CONSTRAINT "PaymentRefund_status_allowed"
  CHECK ("status" IN ('REQUESTED','PENDING','PROCESSING','NEEDS_ATTENTION','PROCESSED','FAILED')) NOT VALID;
ALTER TABLE "PaymentRefund" ADD CONSTRAINT "PaymentRefund_amount_currency_valid"
  CHECK ("amountMinor" > 0 AND "currency" = 'GHS') NOT VALID;
ALTER TABLE "OutboxEvent" ADD CONSTRAINT "OutboxEvent_status_allowed"
  CHECK ("status" IN ('PENDING','PROCESSING','SENT','FAILED')) NOT VALID;
