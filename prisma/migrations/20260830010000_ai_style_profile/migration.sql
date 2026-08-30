-- Optional, customer-controlled style preferences. Row existence represents
-- explicit opt-in; existing customers receive no row and no saved profile.
CREATE TABLE "AiStyleProfile" (
  "userId" TEXT NOT NULL,
  "usualClothingSize" TEXT,
  "shoeSize" TEXT,
  "preferredColors" TEXT NOT NULL DEFAULT '[]',
  "colorsToAvoid" TEXT NOT NULL DEFAULT '[]',
  "preferredStyles" TEXT NOT NULL DEFAULT '[]',
  "coveragePreferences" TEXT NOT NULL DEFAULT '[]',
  "budgetMinGhs" INTEGER,
  "budgetMaxGhs" INTEGER,
  "favoriteCategories" TEXT NOT NULL DEFAULT '[]',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AiStyleProfile_pkey" PRIMARY KEY ("userId"),
  CONSTRAINT "AiStyleProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "AiStyleProfile_usualClothingSize_nonempty" CHECK ("usualClothingSize" IS NULL OR CHAR_LENGTH(BTRIM("usualClothingSize")) > 0),
  CONSTRAINT "AiStyleProfile_shoeSize_nonempty" CHECK ("shoeSize" IS NULL OR CHAR_LENGTH(BTRIM("shoeSize")) > 0),
  CONSTRAINT "AiStyleProfile_budget_nonnegative" CHECK (
    ("budgetMinGhs" IS NULL OR "budgetMinGhs" >= 0) AND
    ("budgetMaxGhs" IS NULL OR "budgetMaxGhs" >= 0)
  ),
  CONSTRAINT "AiStyleProfile_budget_ordered" CHECK (
    "budgetMinGhs" IS NULL OR "budgetMaxGhs" IS NULL OR "budgetMinGhs" <= "budgetMaxGhs"
  )
);
