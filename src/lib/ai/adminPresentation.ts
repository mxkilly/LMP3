import type { AiCustomLookResult } from "./types";

export type AiAdminProductSummary = {
  id: string;
  name: string;
  slug: string;
  currency: "GHS";
  minPrice: number;
  maxPrice: number;
  isRange: boolean;
  availableSizes: string[];
  availableColors: string[];
};

export type AiAdminOutfitItemSummary = {
  slot: string;
  product: AiAdminProductSummary;
  unitPrice: number;
  priceKind: "exact" | "starting";
  requiresSelection: boolean;
};

export type AiAdminMessagePresentation = {
  products: AiAdminProductSummary[];
  outfit: {
    title: string;
    occasion: string;
    currency: "GHS";
    startingTotal: number;
    exactTotal: number | null;
    totalKind: "exact" | "starting";
    requiresSelection: boolean;
    withinBudget: boolean | null;
    items: AiAdminOutfitItemSummary[];
  } | null;
  customLook: AiCustomLookResult | null;
  tools: Array<{ label: string; ok: boolean }>;
};

const TOOL_LABELS: Record<string, string> = {
  search_products: "Searched the live catalogue",
  get_product: "Checked product details",
  get_product_variants: "Checked product options",
  check_inventory: "Checked live inventory",
  find_similar_products: "Found similar products",
  find_products_by_occasion: "Searched by occasion",
  find_products_by_budget: "Searched within budget",
  find_matching_accessories: "Matched accessories",
  build_outfit: "Built an outfit",
  present_custom_look: "Drafted a custom sewing brief",
  get_store_policy: "Checked a published store policy",
  get_store_information: "Checked store information",
  get_order_status: "Checked an authorized order status",
};

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function safeString(value: unknown, maximum: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maximum) : null;
}

function safeNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function safeStringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.flatMap((item) => {
        const safe = safeString(item, 80);
        return safe ? [safe] : [];
      }).slice(0, 12)
    : [];
}

function safeCustomStyleList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.flatMap((item) => {
        const safe = safeString(item, 120);
        return safe ? [safe] : [];
      }).slice(0, 5)
    : [];
}

function safeCustomLook(value: unknown): AiCustomLookResult | null {
  const candidate = record(value);
  if (candidate?.kind !== "CUSTOM_STYLE_IDEA" || !Array.isArray(candidate.ideas)) return null;
  const ideas = candidate.ideas.flatMap((value) => {
    const idea = record(value);
    const title = safeString(idea?.title, 120);
    const occasion = safeString(idea?.occasion, 100);
    const silhouette = safeString(idea?.silhouette, 180);
    const neckline = safeString(idea?.neckline, 160);
    const sleeveStyle = safeString(idea?.sleeveStyle, 160);
    const garmentLength = safeString(idea?.garmentLength, 120);
    const generalFit = safeString(idea?.generalFit, 180);
    const fabricSuitability = safeString(idea?.fabricSuitability, 320);
    const tailorBrief = safeString(idea?.tailorBrief, 700);
    if (!title || !occasion || !silhouette || !neckline || !sleeveStyle || !garmentLength || !generalFit || !fabricSuitability || !tailorBrief) return [];
    return [{
      title,
      occasion,
      silhouette,
      neckline,
      sleeveStyle,
      garmentLength,
      generalFit,
      fabricSuitability,
      liningRecommendation: safeString(idea?.liningRecommendation, 240),
      colourCombinations: safeCustomStyleList(idea?.colourCombinations),
      detailIdeas: safeCustomStyleList(idea?.detailIdeas),
      modestyConsiderations: safeString(idea?.modestyConsiderations, 240),
      shoeSuggestions: safeCustomStyleList(idea?.shoeSuggestions),
      bagSuggestions: safeCustomStyleList(idea?.bagSuggestions),
      accessorySuggestions: safeCustomStyleList(idea?.accessorySuggestions),
      tailorBrief,
    }];
  }).slice(0, 3);
  return ideas.length ? { kind: "CUSTOM_STYLE_IDEA", ideas } : null;
}

function safeProduct(value: unknown): AiAdminProductSummary | null {
  const candidate = record(value);
  const price = record(candidate?.price);
  const inventory = record(candidate?.inventory);
  const id = safeString(candidate?.id, 100);
  const name = safeString(candidate?.name, 160);
  const slug = safeString(candidate?.slug, 160);
  const minPrice = safeNumber(price?.min);
  const maxPrice = safeNumber(price?.max);
  if (!id || !name || !slug || price?.currency !== "GHS" || minPrice == null || maxPrice == null) return null;

  return {
    id,
    name,
    slug,
    currency: "GHS",
    minPrice,
    maxPrice,
    isRange: price.isRange === true,
    availableSizes: safeStringList(inventory?.availableSizes),
    availableColors: safeStringList(inventory?.availableColors),
  };
}

function safeProducts(value: unknown): AiAdminProductSummary[] {
  if (!Array.isArray(value)) return [];
  const products = new Map<string, AiAdminProductSummary>();
  for (const candidate of value) {
    const product = safeProduct(candidate);
    if (product) products.set(product.id, product);
    if (products.size >= 8) break;
  }
  return [...products.values()];
}

function safeOutfit(value: unknown): AiAdminMessagePresentation["outfit"] {
  const candidate = record(value);
  const title = safeString(candidate?.title, 160);
  const occasion = safeString(candidate?.occasion, 80);
  const startingTotal = safeNumber(candidate?.startingTotal);
  if (!candidate || !title || !occasion || candidate.currency !== "GHS" || startingTotal == null || !Array.isArray(candidate.items)) return null;

  const items = candidate.items.flatMap((value): AiAdminOutfitItemSummary[] => {
    const item = record(value);
    const product = safeProduct(item?.product);
    const slot = safeString(item?.slot, 40);
    const unitPrice = safeNumber(item?.unitPrice);
    const priceKind = item?.priceKind === "exact" || item?.priceKind === "starting" ? item.priceKind : null;
    return product && slot && unitPrice != null && priceKind
      ? [{ slot, product, unitPrice, priceKind, requiresSelection: item?.requiresSelection === true }]
      : [];
  }).slice(0, 8);
  if (!items.length) return null;

  return {
    title,
    occasion,
    currency: "GHS",
    startingTotal,
    exactTotal: safeNumber(candidate.exactTotal),
    totalKind: candidate.totalKind === "exact" ? "exact" : "starting",
    requiresSelection: candidate.requiresSelection === true,
    withinBudget: typeof candidate.withinBudget === "boolean" ? candidate.withinBudget : null,
    items,
  };
}

function safeTools(value: unknown): AiAdminMessagePresentation["tools"] {
  if (!Array.isArray(value)) return [];
  const tools = new Map<string, { label: string; ok: boolean }>();
  for (const candidate of value) {
    const tool = record(candidate);
    const name = safeString(tool?.name, 80);
    const label = name ? TOOL_LABELS[name] : undefined;
    if (!label) continue;
    const previous = tools.get(label);
    tools.set(label, { label, ok: (previous?.ok ?? true) && tool?.ok === true });
    if (tools.size >= 12) break;
  }
  return [...tools.values()];
}

export function parseAiAdminMessagePresentation(value: string | null): AiAdminMessagePresentation | null {
  if (!value || value.length > 60_000) return null;
  try {
    const candidate = record(JSON.parse(value));
    if (!candidate) return null;
    const presentation = {
      products: safeProducts(candidate.products),
      outfit: safeOutfit(candidate.outfit),
      customLook: safeCustomLook(candidate.customLook),
      tools: safeTools(candidate.tools),
    };
    return presentation.products.length || presentation.outfit || presentation.customLook || presentation.tools.length ? presentation : null;
  } catch {
    return null;
  }
}
