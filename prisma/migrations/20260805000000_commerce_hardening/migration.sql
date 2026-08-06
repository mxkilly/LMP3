-- Commerce hardening: exact money storage, variant traceability, stock restoration,
-- gift-card ledger, customer service requests, consent records, and audit history.

-- Store monetary values as exact PostgreSQL NUMERIC(12,2). The Prisma application
-- continues to expose JavaScript numbers, while the database no longer stores
-- binary floating-point amounts.
ALTER TABLE "Product" ALTER COLUMN "price" TYPE DECIMAL(12,2) USING ROUND("price"::numeric, 2);
ALTER TABLE "Product" ALTER COLUMN "comparePrice" TYPE DECIMAL(12,2) USING ROUND("comparePrice"::numeric, 2);
ALTER TABLE "ProductVariant" ALTER COLUMN "price" TYPE DECIMAL(12,2) USING ROUND("price"::numeric, 2);
ALTER TABLE "Order" ALTER COLUMN "subtotal" TYPE DECIMAL(12,2) USING ROUND("subtotal"::numeric, 2);
ALTER TABLE "Order" ALTER COLUMN "discount" TYPE DECIMAL(12,2) USING ROUND("discount"::numeric, 2);
ALTER TABLE "Order" ALTER COLUMN "deliveryFee" TYPE DECIMAL(12,2) USING ROUND("deliveryFee"::numeric, 2);
ALTER TABLE "Order" ALTER COLUMN "total" TYPE DECIMAL(12,2) USING ROUND("total"::numeric, 2);
ALTER TABLE "OrderItem" ALTER COLUMN "price" TYPE DECIMAL(12,2) USING ROUND("price"::numeric, 2);
ALTER TABLE "Coupon" ALTER COLUMN "value" TYPE DECIMAL(12,2) USING ROUND("value"::numeric, 2);
ALTER TABLE "Coupon" ALTER COLUMN "minOrder" TYPE DECIMAL(12,2) USING ROUND("minOrder"::numeric, 2);
ALTER TABLE "GiftCard" ALTER COLUMN "initialValue" TYPE DECIMAL(12,2) USING ROUND("initialValue"::numeric, 2);
ALTER TABLE "GiftCard" ALTER COLUMN "balance" TYPE DECIMAL(12,2) USING ROUND("balance"::numeric, 2);

-- Product variant identity and order traceability.
ALTER TABLE "ProductVariant" ADD COLUMN "optionKey" TEXT;
ALTER TABLE "ProductVariant" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;
WITH ranked AS (
  SELECT
    "id",
    COALESCE(NULLIF(LOWER(BTRIM("size")), ''), '_') || '|' ||
      COALESCE(NULLIF(LOWER(BTRIM("color")), ''), '_') AS base_key,
    ROW_NUMBER() OVER (
      PARTITION BY "productId",
        COALESCE(NULLIF(LOWER(BTRIM("size")), ''), '_'),
        COALESCE(NULLIF(LOWER(BTRIM("color")), ''), '_')
      ORDER BY "createdAt", "id"
    ) AS duplicate_number
  FROM "ProductVariant"
)
UPDATE "ProductVariant" AS variant
SET "optionKey" = CASE
  WHEN ranked.duplicate_number = 1 THEN ranked.base_key
  ELSE ranked.base_key || '#legacy-' || variant."id"
END
FROM ranked
WHERE ranked."id" = variant."id";
ALTER TABLE "ProductVariant" ALTER COLUMN "optionKey" SET DEFAULT 'default';
ALTER TABLE "ProductVariant" ALTER COLUMN "optionKey" SET NOT NULL;
CREATE UNIQUE INDEX "ProductVariant_productId_optionKey_key" ON "ProductVariant"("productId", "optionKey");
CREATE INDEX "ProductVariant_productId_isActive_idx" ON "ProductVariant"("productId", "isActive");

-- Normalize and de-duplicate legacy SKUs before adding the global unique index.
UPDATE "ProductVariant"
SET "sku" = NULLIF(UPPER(BTRIM("sku")), '');
WITH ranked_skus AS (
  SELECT "id", ROW_NUMBER() OVER (PARTITION BY "sku" ORDER BY "createdAt", "id") AS duplicate_number
  FROM "ProductVariant"
  WHERE "sku" IS NOT NULL
)
UPDATE "ProductVariant" AS variant
SET "sku" = NULL
FROM ranked_skus
WHERE ranked_skus."id" = variant."id" AND ranked_skus.duplicate_number > 1;
CREATE UNIQUE INDEX "ProductVariant_sku_key" ON "ProductVariant"("sku");

ALTER TABLE "OrderItem" ADD COLUMN "variantId" TEXT;
UPDATE "OrderItem" AS item
SET "variantId" = (
  SELECT variant."id"
  FROM "ProductVariant" AS variant
  WHERE variant."productId" = item."productId"
    AND COALESCE(variant."size", '') = COALESCE(item."size", '')
    AND COALESCE(variant."color", '') = COALESCE(item."color", '')
  ORDER BY variant."createdAt", variant."id"
  LIMIT 1
);
CREATE INDEX "OrderItem_variantId_idx" ON "OrderItem"("variantId");
ALTER TABLE "OrderItem"
  ADD CONSTRAINT "OrderItem_variantId_fkey"
  FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Order cancellation/restock tracking and gift-card application snapshots.
ALTER TABLE "Order" ADD COLUMN "giftCardCode" TEXT;
ALTER TABLE "Order" ADD COLUMN "giftCardAmount" DECIMAL(12,2) NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN "cancelledAt" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN "cancelReason" TEXT;
ALTER TABLE "Order" ADD COLUMN "stockRestoredAt" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN "whatsappUpdatesOptIn" BOOLEAN NOT NULL DEFAULT false;

-- Explicit WhatsApp marketing consent. Legacy rows are retained but are not opted in.
ALTER TABLE "PhoneSignup" ADD COLUMN "normalizedPhone" TEXT;
ALTER TABLE "PhoneSignup" ADD COLUMN "whatsappOptIn" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PhoneSignup" ADD COLUMN "consentAt" TIMESTAMP(3);
ALTER TABLE "PhoneSignup" ADD COLUMN "unsubscribedAt" TIMESTAMP(3);
ALTER TABLE "PhoneSignup" ADD COLUMN "lastSentAt" TIMESTAMP(3);
UPDATE "PhoneSignup"
SET "normalizedPhone" = CASE
  WHEN REGEXP_REPLACE("phone", '[^0-9]', '', 'g') LIKE '0%' THEN
    '+233' || SUBSTRING(REGEXP_REPLACE("phone", '[^0-9]', '', 'g') FROM 2)
  WHEN REGEXP_REPLACE("phone", '[^0-9]', '', 'g') LIKE '233%' THEN
    '+' || REGEXP_REPLACE("phone", '[^0-9]', '', 'g')
  ELSE "phone"
END;
DELETE FROM "PhoneSignup" AS duplicate
USING "PhoneSignup" AS keeper
WHERE duplicate."normalizedPhone" = keeper."normalizedPhone"
  AND (duplicate."createdAt", duplicate."id") > (keeper."createdAt", keeper."id");
ALTER TABLE "PhoneSignup" ALTER COLUMN "normalizedPhone" SET NOT NULL;
CREATE UNIQUE INDEX "PhoneSignup_normalizedPhone_key" ON "PhoneSignup"("normalizedPhone");

ALTER TABLE "StockNotification" ADD COLUMN "sentAt" TIMESTAMP(3);
ALTER TABLE "StockNotification" ADD COLUMN "processingAt" TIMESTAMP(3);
ALTER TABLE "StockNotification" ADD COLUMN "unsubscribedAt" TIMESTAMP(3);
CREATE INDEX "StockNotification_variantId_delivery_idx"
  ON "StockNotification"("variantId", "sentAt", "processingAt");

CREATE TABLE "GiftCardTransaction" (
  "id" TEXT NOT NULL,
  "giftCardId" TEXT NOT NULL,
  "orderId" TEXT,
  "type" TEXT NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "balanceAfter" DECIMAL(12,2) NOT NULL,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GiftCardTransaction_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "GiftCardTransaction_giftCardId_createdAt_idx" ON "GiftCardTransaction"("giftCardId", "createdAt");
CREATE INDEX "GiftCardTransaction_orderId_idx" ON "GiftCardTransaction"("orderId");
ALTER TABLE "GiftCardTransaction"
  ADD CONSTRAINT "GiftCardTransaction_giftCardId_fkey"
  FOREIGN KEY ("giftCardId") REFERENCES "GiftCard"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GiftCardTransaction"
  ADD CONSTRAINT "GiftCardTransaction_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "OrderRequest" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "details" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "adminNotes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OrderRequest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "OrderRequest_orderId_createdAt_idx" ON "OrderRequest"("orderId", "createdAt");
ALTER TABLE "OrderRequest"
  ADD CONSTRAINT "OrderRequest_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "OrderStatusEvent" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "fromStatus" TEXT,
  "toStatus" TEXT NOT NULL,
  "paymentStatus" TEXT,
  "actor" TEXT NOT NULL DEFAULT 'SYSTEM',
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrderStatusEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "OrderStatusEvent_orderId_createdAt_idx" ON "OrderStatusEvent"("orderId", "createdAt");
ALTER TABLE "OrderStatusEvent"
  ADD CONSTRAINT "OrderStatusEvent_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Database-level guardrails. NOT VALID avoids blocking a deployment if legacy data
-- needs cleanup, while all new and updated rows are still checked.
ALTER TABLE "Product" ADD CONSTRAINT "Product_price_positive" CHECK ("price" > 0) NOT VALID;
ALTER TABLE "Product" ADD CONSTRAINT "Product_comparePrice_positive" CHECK ("comparePrice" IS NULL OR "comparePrice" > 0) NOT VALID;
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_stock_nonnegative" CHECK ("stock" >= 0) NOT VALID;
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_price_positive" CHECK ("price" IS NULL OR "price" > 0) NOT VALID;
ALTER TABLE "Order" ADD CONSTRAINT "Order_amounts_nonnegative" CHECK ("subtotal" >= 0 AND "discount" >= 0 AND "deliveryFee" >= 0 AND "total" >= 0 AND "giftCardAmount" >= 0) NOT VALID;
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_price_quantity_valid" CHECK ("price" >= 0 AND "quantity" > 0) NOT VALID;
ALTER TABLE "Order" ADD CONSTRAINT "Order_status_allowed" CHECK ("status" IN ('PENDING','CONFIRMED','PROCESSING','SHIPPED','DELIVERED','CANCELLED')) NOT VALID;
ALTER TABLE "Order" ADD CONSTRAINT "Order_paymentStatus_allowed" CHECK ("paymentStatus" IN ('PENDING','PAID','FAILED','REFUNDED')) NOT VALID;
ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_type_allowed" CHECK ("type" IN ('PERCENTAGE','FIXED')) NOT VALID;
ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_value_valid" CHECK ("value" > 0 AND ("type" <> 'PERCENTAGE' OR "value" <= 100)) NOT VALID;
ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_usage_valid" CHECK ("usedCount" >= 0 AND ("maxUses" IS NULL OR "maxUses" > 0) AND ("maxUses" IS NULL OR "usedCount" <= "maxUses")) NOT VALID;
ALTER TABLE "GiftCard" ADD CONSTRAINT "GiftCard_balance_nonnegative" CHECK ("initialValue" > 0 AND "balance" >= 0 AND "balance" <= "initialValue") NOT VALID;
ALTER TABLE "OrderRequest" ADD CONSTRAINT "OrderRequest_type_allowed" CHECK ("type" IN ('CANCELLATION','RETURN')) NOT VALID;
ALTER TABLE "OrderRequest" ADD CONSTRAINT "OrderRequest_status_allowed" CHECK ("status" IN ('PENDING','APPROVED','REJECTED','COMPLETED')) NOT VALID;

-- Prevent two concurrent customer submissions from creating duplicate open
-- cancellation or return requests for the same order.
CREATE UNIQUE INDEX "OrderRequest_orderId_type_pending_key"
ON "OrderRequest"("orderId", "type")
WHERE "status" = 'PENDING';
