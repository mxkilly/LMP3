-- Product discovery interactions are consent-gated and pseudonymous. No raw IP or device address is stored.
CREATE TABLE "ProductInteraction" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "userId" TEXT,
    "identityHash" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "day" TIMESTAMP(3) NOT NULL,
    "weight" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProductInteraction_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ProductInteraction_eventType_check" CHECK ("eventType" IN ('PRODUCT_VIEW', 'PRODUCT_CLICK', 'SIZE_FINDER', 'SHARE', 'WISHLIST_ADD', 'QUICK_ADD', 'ADD_TO_BAG', 'NOTIFY_ME')),
    CONSTRAINT "ProductInteraction_weight_check" CHECK ("weight" >= 0),
    CONSTRAINT "ProductInteraction_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProductInteraction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ProductInteraction_productId_identityHash_eventType_day_key" ON "ProductInteraction"("productId", "identityHash", "eventType", "day");
CREATE INDEX "ProductInteraction_identityHash_day_idx" ON "ProductInteraction"("identityHash", "day");
CREATE INDEX "ProductInteraction_productId_eventType_day_idx" ON "ProductInteraction"("productId", "eventType", "day");
CREATE INDEX "ProductInteraction_expiresAt_idx" ON "ProductInteraction"("expiresAt");

CREATE TABLE "ProductSizeMeasurement" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "sizeLabel" TEXT NOT NULL,
    "chestCm" DOUBLE PRECISION,
    "bustCm" DOUBLE PRECISION,
    "underbustCm" DOUBLE PRECISION,
    "waistCm" DOUBLE PRECISION,
    "hipsCm" DOUBLE PRECISION,
    "garmentLengthCm" DOUBLE PRECISION,
    "inseamCm" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProductSizeMeasurement_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ProductSizeMeasurement_positive_check" CHECK (
      ("chestCm" IS NULL OR "chestCm" > 0) AND
      ("bustCm" IS NULL OR "bustCm" > 0) AND
      ("underbustCm" IS NULL OR "underbustCm" > 0) AND
      ("waistCm" IS NULL OR "waistCm" > 0) AND
      ("hipsCm" IS NULL OR "hipsCm" > 0) AND
      ("garmentLengthCm" IS NULL OR "garmentLengthCm" > 0) AND
      ("inseamCm" IS NULL OR "inseamCm" > 0)
    ),
    CONSTRAINT "ProductSizeMeasurement_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ProductSizeMeasurement_productId_sizeLabel_key" ON "ProductSizeMeasurement"("productId", "sizeLabel");
CREATE INDEX "ProductSizeMeasurement_productId_idx" ON "ProductSizeMeasurement"("productId");

CREATE TABLE "ProductVisualization" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "sourceImageId" TEXT NOT NULL,
    "sourceVersion" TEXT NOT NULL,
    "presentation" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "imageUrl" TEXT,
    "errorCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProductVisualization_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ProductVisualization_presentation_check" CHECK ("presentation" IN ('FEMALE', 'MALE')),
    CONSTRAINT "ProductVisualization_status_check" CHECK ("status" IN ('PENDING', 'READY', 'FAILED')),
    CONSTRAINT "ProductVisualization_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProductVisualization_sourceImageId_fkey" FOREIGN KEY ("sourceImageId") REFERENCES "ProductImage"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ProductVisualization_productId_sourceImageId_sourceVersion_presentation_model_key" ON "ProductVisualization"("productId", "sourceImageId", "sourceVersion", "presentation", "model");
-- A database-enforced claim prevents concurrent cache misses from starting multiple paid generations.
CREATE UNIQUE INDEX "ProductVisualization_one_pending_product_model_key" ON "ProductVisualization"("productId", "model") WHERE "status" = 'PENDING';
CREATE INDEX "ProductVisualization_productId_status_idx" ON "ProductVisualization"("productId", "status");
CREATE INDEX "ProductVisualization_status_updatedAt_idx" ON "ProductVisualization"("status", "updatedAt");
