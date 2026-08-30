import { z } from "zod";

export const AI_STYLE_PROFILE_MAX_LIST_VALUES = 8;
export const AI_STYLE_PROFILE_MAX_BUDGET_GHS = 1_000_000;
export const AI_STYLE_COVERAGE_PREFERENCES = [
  "modest",
  "more_coverage",
  "sleeves",
  "floor_length",
  "avoid_sleeveless",
] as const;

const safePreferenceToken = z.string()
  .trim()
  .min(1)
  .max(40)
  .regex(
    /^[\p{L}\p{N}][\p{L}\p{N} &+.'()/-]*$/u,
    "Use short fashion terms without instructions or special formatting.",
  )
  .transform((value) => value.replace(/ {2,}/g, " "));

const safeSize = z.string()
  .trim()
  .min(1)
  .max(20)
  .regex(/^[\p{L}\p{N}][\p{L}\p{N} .+/-]*$/u, "Enter a short size such as M, UK 12, or EU 39.")
  .transform((value) => value.replace(/ {2,}/g, " "));

function uniqueCaseInsensitive(values: string[]): string[] {
  const unique = new Map<string, string>();
  for (const value of values) {
    const key = value.toLocaleLowerCase("en");
    if (!unique.has(key)) unique.set(key, value);
  }
  return [...unique.values()];
}

const preferenceList = z.array(safePreferenceToken)
  .max(AI_STYLE_PROFILE_MAX_LIST_VALUES)
  .transform(uniqueCaseInsensitive);

const coverageList = z.array(z.enum(AI_STYLE_COVERAGE_PREFERENCES))
  .max(AI_STYLE_COVERAGE_PREFERENCES.length)
  .transform(uniqueCaseInsensitive);

const nullableBudget = z.number()
  .int("Enter a whole Ghana cedi amount.")
  .min(0)
  .max(AI_STYLE_PROFILE_MAX_BUDGET_GHS)
  .nullable();

const styleProfileFieldsSchema = z.object({
  usualClothingSize: safeSize.nullable(),
  shoeSize: safeSize.nullable(),
  preferredColors: preferenceList,
  colorsToAvoid: preferenceList,
  preferredStyles: preferenceList,
  coveragePreferences: coverageList,
  budgetMinGhs: nullableBudget,
  budgetMaxGhs: nullableBudget,
  favoriteCategories: preferenceList,
}).strict();

function validateBudgetRange(
  value: { budgetMinGhs?: number | null; budgetMaxGhs?: number | null },
  context: z.RefinementCtx,
) {
  if (value.budgetMinGhs != null && value.budgetMaxGhs != null && value.budgetMinGhs > value.budgetMaxGhs) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["budgetMaxGhs"],
      message: "Maximum budget must be greater than or equal to minimum budget.",
    });
  }
}

export const aiStyleProfileValuesSchema = styleProfileFieldsSchema.superRefine(validateBudgetRange);
export const aiStyleProfilePatchSchema = styleProfileFieldsSchema.partial()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one style preference field.")
  .superRefine(validateBudgetRange);

export type AiStyleProfileValues = z.infer<typeof styleProfileFieldsSchema>;
export type AiStyleProfilePatch = z.infer<typeof aiStyleProfilePatchSchema>;
export type AiStyleProfile = AiStyleProfileValues & { updatedAt: string };
export type AiStyleProfileModelData = Partial<AiStyleProfileValues>;

export type AiConversationStyleOverrides = {
  size?: string;
  budget?: number;
  preferredColors?: string[];
  avoidedColors?: string[];
  coverage?: string;
  avoidSleeveless?: string;
  suppressedSavedProfileFields?: Array<
    | "usualClothingSize"
    | "shoeSize"
    | "budget"
    | "preferredColors"
    | "colorsToAvoid"
    | "preferredStyles"
    | "coveragePreferences"
    | "favoriteCategories"
  >;
};

const STYLE_PROFILE_RELEVANCE = /\b(?:style|styling|wear|outfit|look|match|matching|recommend|suggest|similar|alternative|cheaper|budget|size|colou?r|fabric|ankara|sew|sewing|tailor|seamstress|dress|gown|top|shirt|skirt|trousers?|jeans|jumpsuit|shoe|heel|sandal|sneaker|bag|handbag|accessor(?:y|ies)|jewellery|jewelry|wedding|engagement|graduation|party|interview|church|funeral|occasion)\b/i;
const NON_STYLE_SUPPORT_INTENT = /\b(?:track|order status|delivery|shipping|return|refund|exchange|payment|paystack|privacy|terms|policy|complaint|human support)\b/i;

/** Keep optional profile data out of provider context for unrelated support turns. */
export function shouldUseAiStyleProfile(
  currentMessage: string,
  hasImage = false,
  recentConversationContext = "",
): boolean {
  if (hasImage) return true;
  const explicitStyleRequest = /\b(?:style|styling|wear|outfit|look|match|recommend|suggest)\b/i.test(currentMessage);
  if (NON_STYLE_SUPPORT_INTENT.test(currentMessage) && !explicitStyleRequest) return false;
  const hasStyleSignal = STYLE_PROFILE_RELEVANCE.test(`${currentMessage}\n${recentConversationContext}`);
  if (!hasStyleSignal) return false;
  return true;
}

/**
 * Remove saved values superseded by explicit conversation choices. This is a
 * read-only projection: it never mutates or persists the customer profile.
 */
export function styleProfileForConversation(
  profile: AiStyleProfile,
  overrides: AiConversationStyleOverrides,
): AiStyleProfileModelData {
  const projected: AiStyleProfileModelData = {
    usualClothingSize: profile.usualClothingSize,
    shoeSize: profile.shoeSize,
    preferredColors: [...profile.preferredColors],
    colorsToAvoid: [...profile.colorsToAvoid],
    preferredStyles: [...profile.preferredStyles],
    coveragePreferences: [...profile.coveragePreferences],
    budgetMinGhs: profile.budgetMinGhs,
    budgetMaxGhs: profile.budgetMaxGhs,
    favoriteCategories: [...profile.favoriteCategories],
  };
  const suppressed = new Set(overrides.suppressedSavedProfileFields ?? []);
  if (overrides.size !== undefined || suppressed.has("usualClothingSize")) delete projected.usualClothingSize;
  if (suppressed.has("shoeSize")) delete projected.shoeSize;
  if (overrides.budget !== undefined || suppressed.has("budget")) {
    delete projected.budgetMinGhs;
    delete projected.budgetMaxGhs;
  }
  if (overrides.preferredColors !== undefined || suppressed.has("preferredColors")) delete projected.preferredColors;
  if (overrides.avoidedColors !== undefined || suppressed.has("colorsToAvoid")) delete projected.colorsToAvoid;
  if (suppressed.has("preferredStyles")) delete projected.preferredStyles;
  if (overrides.coverage !== undefined || overrides.avoidSleeveless !== undefined || suppressed.has("coveragePreferences")) {
    delete projected.coveragePreferences;
  }
  if (suppressed.has("favoriteCategories")) delete projected.favoriteCategories;
  return projected;
}

export type AiStyleProfileStoredRecord = {
  userId: string;
  usualClothingSize: string | null;
  shoeSize: string | null;
  preferredColors: string;
  colorsToAvoid: string;
  preferredStyles: string;
  coveragePreferences: string;
  budgetMinGhs: number | null;
  budgetMaxGhs: number | null;
  favoriteCategories: string;
  updatedAt: Date | string;
};

export type AiStyleProfileStoredValues = Omit<AiStyleProfileStoredRecord, "userId" | "updatedAt">;

export type AiStyleProfileRepository = {
  findByUserId: (userId: string) => Promise<AiStyleProfileStoredRecord | null>;
  upsertForUser: (userId: string, values: AiStyleProfileStoredValues) => Promise<AiStyleProfileStoredRecord>;
  deleteForUser: (userId: string) => Promise<void>;
};

export function emptyAiStyleProfileValues(): AiStyleProfileValues {
  return {
    usualClothingSize: null,
    shoeSize: null,
    preferredColors: [],
    colorsToAvoid: [],
    preferredStyles: [],
    coveragePreferences: [],
    budgetMinGhs: null,
    budgetMaxGhs: null,
    favoriteCategories: [],
  };
}

function parseStoredList(value: string, schema: typeof preferenceList): string[];
function parseStoredList(value: string, schema: typeof coverageList): Array<(typeof AI_STYLE_COVERAGE_PREFERENCES)[number]>;
function parseStoredList(value: string, schema: typeof preferenceList | typeof coverageList): string[] {
  try {
    const parsed = schema.safeParse(JSON.parse(value) as unknown);
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

function safeStoredSize(value: string | null): string | null {
  const parsed = safeSize.nullable().safeParse(value);
  return parsed.success ? parsed.data : null;
}

function valuesFromRecord(record: AiStyleProfileStoredRecord): AiStyleProfileValues {
  return aiStyleProfileValuesSchema.parse({
    usualClothingSize: safeStoredSize(record.usualClothingSize),
    shoeSize: safeStoredSize(record.shoeSize),
    preferredColors: parseStoredList(record.preferredColors, preferenceList),
    colorsToAvoid: parseStoredList(record.colorsToAvoid, preferenceList),
    preferredStyles: parseStoredList(record.preferredStyles, preferenceList),
    coveragePreferences: parseStoredList(record.coveragePreferences, coverageList),
    budgetMinGhs: record.budgetMinGhs,
    budgetMaxGhs: record.budgetMaxGhs,
    favoriteCategories: parseStoredList(record.favoriteCategories, preferenceList),
  });
}

function publicProfile(record: AiStyleProfileStoredRecord): AiStyleProfile {
  const date = record.updatedAt instanceof Date ? record.updatedAt : new Date(record.updatedAt);
  return { ...valuesFromRecord(record), updatedAt: date.toISOString() };
}

function storedValues(values: AiStyleProfileValues): AiStyleProfileStoredValues {
  return {
    usualClothingSize: values.usualClothingSize,
    shoeSize: values.shoeSize,
    preferredColors: JSON.stringify(values.preferredColors),
    colorsToAvoid: JSON.stringify(values.colorsToAvoid),
    preferredStyles: JSON.stringify(values.preferredStyles),
    coveragePreferences: JSON.stringify(values.coveragePreferences),
    budgetMinGhs: values.budgetMinGhs,
    budgetMaxGhs: values.budgetMaxGhs,
    favoriteCategories: JSON.stringify(values.favoriteCategories),
  };
}

export function isAiStyleProfileEmpty(values: AiStyleProfileValues): boolean {
  return values.usualClothingSize === null &&
    values.shoeSize === null &&
    values.preferredColors.length === 0 &&
    values.colorsToAvoid.length === 0 &&
    values.preferredStyles.length === 0 &&
    values.coveragePreferences.length === 0 &&
    values.budgetMinGhs === null &&
    values.budgetMaxGhs === null &&
    values.favoriteCategories.length === 0;
}

function requireOwnerId(userId: string): string {
  const normalized = userId.trim();
  if (!normalized || normalized.length > 100) throw new Error("Style profile owner is unavailable.");
  return normalized;
}

export function createAiStyleProfileService(repository: AiStyleProfileRepository) {
  return {
    async getForUser(userId: string): Promise<AiStyleProfile | null> {
      const ownerId = requireOwnerId(userId);
      const record = await repository.findByUserId(ownerId);
      if (!record || record.userId !== ownerId) return null;
      return publicProfile(record);
    },

    async patchForUser(userId: string, input: unknown): Promise<AiStyleProfile | null> {
      const ownerId = requireOwnerId(userId);
      const patch = aiStyleProfilePatchSchema.parse(input);
      const currentRecord = await repository.findByUserId(ownerId);
      const current = currentRecord?.userId === ownerId ? valuesFromRecord(currentRecord) : emptyAiStyleProfileValues();
      const next = aiStyleProfileValuesSchema.parse({ ...current, ...patch });

      if (isAiStyleProfileEmpty(next)) {
        await repository.deleteForUser(ownerId);
        return null;
      }

      const saved = await repository.upsertForUser(ownerId, storedValues(next));
      if (saved.userId !== ownerId) throw new Error("Style profile ownership check failed.");
      return publicProfile(saved);
    },

    async deleteForUser(userId: string): Promise<void> {
      await repository.deleteForUser(requireOwnerId(userId));
    },
  };
}
