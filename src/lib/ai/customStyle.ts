import type { FunctionTool } from "openai/resources/responses/responses";
import { z } from "zod";
import type { AiCustomLookResult } from "./types";

export const AI_CUSTOM_STYLE_TOOL_NAME = "present_custom_look" as const;
const CUSTOM_STYLE_KIND = "CUSTOM_STYLE_IDEA" as const;

const requiredText = (maximum: number) => z.string().trim().min(1).max(maximum);
const optionalText = (maximum: number) => requiredText(maximum).nullable();
const shortList = z.array(requiredText(120)).max(5);

const catalogOrCommerceClaimPatterns = [
  /\blampsi\b/iu,
  /\b(?:catalog(?:ue)?|store|shop)\s+(?:product|item|listing)\b/iu,
  /\b(?:official|authentic|genuine|real|live)\s+(?:catalog(?:ue)?\s+)?(?:product|item|listing)\b/iu,
  /\b(?:this|the|our)\s+(?:design|dress|garment|look|style)\s+is\s+(?:an?\s+)?(?:catalog(?:ue)?\s+)?(?:product|item|listing)\b/iu,
  /\b(?:product|item)\s*(?:id|number|#)\b/iu,
  /(?:[$£€¥₦₵¢]\s*\d|\b(?:ngn|usd|gbp|eur|ghs|ghc|zar|kes)\s*[$£€¥₦₵¢]?\s*\d|\b\d[\d,.]*\s*(?:ngn|usd|gbp|eur|ghs|ghc|zar|kes|naira|dollars?|pounds?|euros?|cedis?|shillings?)\b|\b(?:price(?:d)?|costs?|retails?|selling\s+for)\s*(?:is|at|from|for|around|about|approximately|:|=)?\s*[$£€¥₦₵¢]?\s*\d)/iu,
  /\b(?:ngn|usd|gbp|eur|ghs|zar|kes|naira|dollars?|pounds?|euros?|cedis?|shillings?)\b/iu,
  /\b(?:stock|inventory|availability|unavailable|sold\s+out|back[-\s]?order(?:ed)?|pre[-\s]?order(?:ed)?|sku|variants?)\b/iu,
  /\b(?:only|just)\s+\d+\s+(?:left|remaining)\b/iu,
  /\b(?:available|ready)\s+(?:now|today|to\s+(?:buy|order|purchase)|for\s+(?:sale|purchase)|in\b|from\b)/iu,
  /\b(?:this|it|the\s+(?:design|dress|garment|look|style|product|item))\s+(?:is|remains|will\s+be)\s+(?:currently\s+)?available\b/iu,
] as const;

const exactMeasurementPatterns = [
  /\b\d+(?:[.,]\d+)?(?:\s*(?:-|\u2013|\u2014|to)\s*\d+(?:[.,]\d+)?)?\s*(?:mm|millimet(?:er|re)s?|cm|centimet(?:er|re)s?|inches?|feet|foot|yards?|met(?:er|re)s?)\b/iu,
  /\b\d+(?:[.,]\d+)?(?:\s*(?:-|\u2013|\u2014|to)\s*\d+(?:[.,]\d+)?)?\s*(?:in|ft|yd)\.(?=\s|$|[),;:])/iu,
  /\b\d+(?:[.,]\d+)?\s*(?:-\s*)?in(?=\s*(?:$|[),.;:]))/iu,
  /\b\d+(?:[.,]\d+)?\s*(?:["\u2033]|['\u2032])/u,
  /\b(?:body|garment|dress|skirt|sleeve|hem|bodice|jacket|trousers?|pants?)\s+(?:(?:finished|total|target|exact)\s+)?(?:measurement|length|width|circumference|depth|drop|size)\s*(?:is|of|at|:|=|to)?\s*\d/iu,
  /\b(?:bust|chest|waist|hips?|shoulders?|inseam|outseam|armhole|neck|wrist|thigh|calf|height)\s*(?:(?:measurement|length|width|circumference|depth|drop|size)\s*)?(?:is|of|at|:|=|to)?\s*\d/iu,
] as const;

function normaliseSemanticText(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\u2060\uFEFF]/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

function containsForbiddenCustomStyleClaim(value: string, field: string): boolean {
  const text = normaliseSemanticText(value);
  if (catalogOrCommerceClaimPatterns.some((pattern) => pattern.test(text))) return true;
  if (exactMeasurementPatterns.some((pattern) => pattern.test(text))) return true;

  // The tool has no trusted record of customer-supplied dimensions. A bare
  // numeric garment length therefore cannot be proven safe, while descriptive
  // values such as "floor-length" and "three-quarter length" remain valid.
  return field === "garmentLength" && /^(?:about|approximately|around)?\s*\d+(?:[.,]\d+)?(?:\s*(?:-|\u2013|\u2014|to)\s*\d+(?:[.,]\d+)?)?$/iu.test(text);
}

const aiCustomLookIdeaShapeSchema = z.object({
  title: requiredText(120),
  occasion: requiredText(100),
  silhouette: requiredText(180),
  neckline: requiredText(160),
  sleeveStyle: requiredText(160),
  garmentLength: requiredText(120),
  generalFit: requiredText(180),
  fabricSuitability: requiredText(320),
  liningRecommendation: optionalText(240),
  colourCombinations: shortList,
  detailIdeas: shortList,
  modestyConsiderations: optionalText(240),
  shoeSuggestions: shortList,
  bagSuggestions: shortList,
  accessorySuggestions: shortList,
  tailorBrief: requiredText(700),
}).strict();

export const aiCustomLookIdeaSchema = aiCustomLookIdeaShapeSchema.superRefine((idea, context) => {
  for (const [field, value] of Object.entries(idea)) {
    const values = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
    values.forEach((text, index) => {
      if (!containsForbiddenCustomStyleClaim(text, field)) return;
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Custom style ideas cannot contain catalog, commerce, or unverified measurement claims.",
        path: Array.isArray(value) ? [field, index] : [field],
      });
    });
  }
});

export const aiCustomLookArgumentsSchema = z.object({
  ideas: z.array(aiCustomLookIdeaSchema).min(1).max(3),
}).strict();

const nullableTextJson = (description: string, maxLength: number) => ({
  anyOf: [
    { type: "string", minLength: 1, maxLength, description },
    { type: "null" },
  ],
});

const textListJson = (description: string) => ({
  type: "array",
  maxItems: 5,
  items: { type: "string", minLength: 1, maxLength: 120 },
  description,
});

const ideaProperties = {
  title: { type: "string", minLength: 1, maxLength: 120, description: "A concise creative concept name. Never use a LAMPSI product name." },
  occasion: { type: "string", minLength: 1, maxLength: 100, description: "The customer-stated or proposed occasion." },
  silhouette: { type: "string", minLength: 1, maxLength: 180, description: "General garment silhouette without body-shape inference or measurements." },
  neckline: { type: "string", minLength: 1, maxLength: 160, description: "Suggested neckline construction." },
  sleeveStyle: { type: "string", minLength: 1, maxLength: 160, description: "Suggested sleeve treatment." },
  garmentLength: { type: "string", minLength: 1, maxLength: 120, description: "General length such as midi or floor-length; never give an unsupplied numeric measurement." },
  generalFit: { type: "string", minLength: 1, maxLength: 180, description: "General fit such as relaxed or tailored, based only on customer-stated preferences." },
  fabricSuitability: { type: "string", minLength: 1, maxLength: 320, description: "Why the supplied or proposed fabric may suit the concept, with uncertainty where visual evidence is limited." },
  liningRecommendation: nullableTextJson("A conditional lining recommendation, or null when it is not needed or cannot be determined.", 240),
  colourCombinations: textListJson("Up to five generic colour-palette suggestions."),
  detailIdeas: textListJson("Up to five generic embellishment or construction-detail ideas."),
  modestyConsiderations: nullableTextJson("Optional coverage or modesty adaptations based only on the customer's request.", 240),
  shoeSuggestions: textListJson("Generic shoe types or colours only, not claimed LAMPSI products."),
  bagSuggestions: textListJson("Generic bag types or colours only, not claimed LAMPSI products."),
  accessorySuggestions: textListJson("Generic accessory types only, not claimed LAMPSI products."),
  tailorBrief: { type: "string", minLength: 1, maxLength: 700, description: "A concise construction brief for a tailor or seamstress. Omit exact measurements unless the customer supplied them." },
} as const;

export const AI_CUSTOM_STYLE_TOOL_DEFINITION: FunctionTool = {
  type: "function",
  name: AI_CUSTOM_STYLE_TOOL_NAME,
  description: "Present one to three clearly labelled CUSTOM STYLE IDEA sewing concepts. These are creative concepts, never LAMPSI catalog products, and this tool has no commerce or persistence side effects.",
  strict: true,
  parameters: {
    type: "object",
    additionalProperties: false,
    properties: {
      ideas: {
        type: "array",
        minItems: 1,
        maxItems: 3,
        items: {
          type: "object",
          additionalProperties: false,
          properties: ideaProperties,
          required: Object.keys(ideaProperties),
        },
      },
    },
    required: ["ideas"],
  },
};

export type AiCustomStyleToolResult =
  | { ok: true; tool: typeof AI_CUSTOM_STYLE_TOOL_NAME; data: AiCustomLookResult }
  | { ok: false; tool: typeof AI_CUSTOM_STYLE_TOOL_NAME; error: { code: "INVALID_ARGUMENTS"; message: string } };

/** Validate model-authored creative content without touching a provider or database. */
export function executeCustomStyleTool(argumentsValue: unknown): AiCustomStyleToolResult {
  const parsed = aiCustomLookArgumentsSchema.safeParse(argumentsValue);
  if (!parsed.success) {
    return {
      ok: false,
      tool: AI_CUSTOM_STYLE_TOOL_NAME,
      error: { code: "INVALID_ARGUMENTS", message: "That custom style idea could not be presented safely." },
    };
  }
  return {
    ok: true,
    tool: AI_CUSTOM_STYLE_TOOL_NAME,
    data: { kind: CUSTOM_STYLE_KIND, ideas: parsed.data.ideas },
  };
}

export function customLookFromToolResult(value: unknown): AiCustomLookResult | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as { ok?: unknown; tool?: unknown; data?: unknown };
  if (candidate.ok !== true || candidate.tool !== AI_CUSTOM_STYLE_TOOL_NAME) return null;
  const parsed = z.object({
    kind: z.literal(CUSTOM_STYLE_KIND),
    ideas: z.array(aiCustomLookIdeaSchema).min(1).max(3),
  }).strict().safeParse(candidate.data);
  return parsed.success ? parsed.data : null;
}

export function parseCustomLookPresentation(value: unknown): AiCustomLookResult | null {
  const parsed = z.object({
    kind: z.literal(CUSTOM_STYLE_KIND),
    ideas: z.array(aiCustomLookIdeaSchema).min(1).max(3),
  }).strict().safeParse(value);
  return parsed.success ? parsed.data : null;
}
