export type AiConversationPreferences = {
  occasion?: string;
  size?: string;
  budget?: number;
  preferredColors?: string[];
  avoidedColors?: string[];
  coverage?: "more_coverage" | "modest";
  avoidSleeveless?: "yes";
  suppressedSavedProfileFields?: SavedProfileSuppression[];
};

export const SAVED_PROFILE_SUPPRESSIONS = [
  "usualClothingSize",
  "shoeSize",
  "budget",
  "preferredColors",
  "colorsToAvoid",
  "preferredStyles",
  "coveragePreferences",
  "favoriteCategories",
] as const;
export type SavedProfileSuppression = (typeof SAVED_PROFILE_SUPPRESSIONS)[number];

const FORGET_PREFERENCE_REQUEST = /\b(?:forget|do not remember|don['’]?t remember|stop remembering|remove (?:that|this|it|my))\b/i;
const COLOUR_WORD = /\b(?:black|white|red|blue|navy|green|pink|purple|yellow|orange|brown|beige|cream|gold|silver|grey|gray|burgundy|maroon)\b/i;

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.toLowerCase()))].slice(0, 8);
}

function uniqueSuppressions(values: SavedProfileSuppression[]): SavedProfileSuppression[] {
  return [...new Set(values)];
}

/**
 * Apply explicit conversation-only preferences, including removal requests.
 * A forget request never becomes a new positive preference. Persistent profile
 * changes still require the authenticated Account confirmation surface.
 */
export function applyConversationPreferenceUpdate(
  current: AiConversationPreferences,
  message: string,
  extracted: Partial<AiConversationPreferences>,
): AiConversationPreferences {
  if (!FORGET_PREFERENCE_REQUEST.test(message)) {
    const next: AiConversationPreferences = {
      ...current,
      ...extracted,
      ...(extracted.preferredColors
        ? { preferredColors: unique([...(current.preferredColors ?? []), ...extracted.preferredColors]) }
        : {}),
      ...(extracted.avoidedColors
        ? { avoidedColors: unique([...(current.avoidedColors ?? []), ...extracted.avoidedColors]) }
        : {}),
    };
    const suppressions = new Set(next.suppressedSavedProfileFields ?? []);
    if (extracted.size !== undefined) suppressions.delete("usualClothingSize");
    if (extracted.budget !== undefined) suppressions.delete("budget");
    if (extracted.preferredColors !== undefined) suppressions.delete("preferredColors");
    if (extracted.avoidedColors !== undefined) suppressions.delete("colorsToAvoid");
    if (extracted.coverage !== undefined || extracted.avoidSleeveless !== undefined) {
      suppressions.delete("coveragePreferences");
    }
    if (suppressions.size) next.suppressedSavedProfileFields = [...suppressions];
    else delete next.suppressedSavedProfileFields;
    return next;
  }

  const normalized = message.toLowerCase();
  if (/\b(?:everything|all (?:of )?(?:my )?(?:style )?preferences|my (?:saved )?style profile)\b/.test(normalized)) {
    return { suppressedSavedProfileFields: [...SAVED_PROFILE_SUPPRESSIONS] };
  }

  const next = { ...current };
  const suppressions = [...(current.suppressedSavedProfileFields ?? [])];
  if (/\bshoe size\b/.test(normalized)) {
    delete next.size;
    suppressions.push("shoeSize");
  } else if (/\b(?:clothing |dress )?size\b/.test(normalized)) {
    delete next.size;
    suppressions.push("usualClothingSize");
  }
  if (/\b(?:budget|price range|spending limit)\b/.test(normalized)) {
    delete next.budget;
    suppressions.push("budget");
  }
  if (/\bcolou?r(?:s)?\b/.test(normalized) || COLOUR_WORD.test(normalized)) {
    delete next.preferredColors;
    delete next.avoidedColors;
    suppressions.push("preferredColors", "colorsToAvoid");
  }
  if (/\b(?:coverage|modest|modesty|sleeveless|sleeves?)\b/.test(normalized)) {
    delete next.coverage;
    delete next.avoidSleeveless;
    suppressions.push("coveragePreferences");
  }
  if (/\b(?:occasion|wedding|engagement|graduation|church|funeral|birthday|interview|beach|vacation|holiday|dinner|party|ceremony|event)\b/.test(normalized)) {
    delete next.occasion;
  }
  if (/\b(?:preferred styles?|style choices?)\b/.test(normalized)) suppressions.push("preferredStyles");
  if (/\b(?:favou?rite categories|product categories)\b/.test(normalized)) suppressions.push("favoriteCategories");
  if (suppressions.length) next.suppressedSavedProfileFields = uniqueSuppressions(suppressions);
  return next;
}
