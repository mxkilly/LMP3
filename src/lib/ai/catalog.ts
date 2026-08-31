import type { Prisma } from "@prisma/client";
import type {
  AiAccessoryType,
  AiCatalogMatch,
  AiCatalogProduct,
  AiCatalogSearchResult,
  AiCatalogVariant,
  AiCoverage,
  AiFormality,
  AiInventoryResult,
  AiOccasion,
  AiOutfitItem,
  AiOutfitResult,
  AiOutfitSlot,
  BudgetProductsInput,
  CatalogSearchInput,
  MatchingAccessoriesInput,
  OccasionProductsInput,
  OutfitBuilderInput,
  SimilarProductsInput,
} from "./types";

const AI_CATALOG_CURRENCY = "GHS" as const;

const MAX_CATALOG_CANDIDATES = 160;
const DEFAULT_RESULT_LIMIT = 6;
const MAX_RESULT_LIMIT = 12;
const MAX_TOOL_IMAGES = 3;
const MAX_DESCRIPTION_LENGTH = 1_200;
const MAX_SIGNAL_TERMS = 12;

export const OCCASION_SIGNALS: Record<AiOccasion, readonly string[]> = {
  wedding: ["wedding", "guest", "gown", "dress", "occasion", "formal"],
  engagement: ["engagement", "occasion", "dress", "set", "elegant", "formal"],
  graduation: ["graduation", "dress", "jumpsuit", "smart", "formal", "occasion"],
  church: ["church", "modest", "midi", "maxi", "dress", "formal"],
  funeral: ["funeral", "black", "modest", "formal", "midi", "maxi"],
  birthday: ["birthday", "party", "dress", "sequin", "occasion", "night"],
  date_night: ["date", "dinner", "night", "dress", "elegant", "occasion"],
  corporate_event: ["corporate", "office", "professional", "blazer", "formal", "smart"],
  interview: ["interview", "office", "professional", "blazer", "formal", "smart"],
  beach: ["beach", "swim", "linen", "sundress", "sandals", "vacation"],
  vacation: ["vacation", "beach", "casual", "linen", "sundress", "resort"],
  dinner: ["dinner", "evening", "dress", "elegant", "formal", "occasion"],
  party: ["party", "sequin", "night", "dress", "bodycon", "occasion"],
  traditional_ceremony: ["traditional", "ankara", "kente", "african", "ceremony", "occasion"],
  bridal_event: ["bridal", "wedding", "white", "occasion", "dress", "elegant"],
  casual_weekend: ["casual", "weekend", "denim", "jeans", "top", "sneakers"],
};

export const ACCESSORY_SIGNALS: Record<AiAccessoryType, readonly string[]> = {
  shoes: ["shoes", "heel", "heels", "sandals", "sneakers", "mules", "footwear"],
  bags: ["bag", "bags", "clutch", "handbag", "purse", "backpack"],
  accessories: ["accessory", "accessories", "jewelry", "jewellery", "belt", "scarf"],
};

export const OUTFIT_SLOT_SIGNALS: Record<AiOutfitSlot, readonly string[]> = {
  main: ["dress", "gown", "jumpsuit", "romper", "set", "coord", "kaftan"],
  top: ["top", "shirt", "blouse", "bodysuit", "cami", "polo", "blazer"],
  bottom: ["trousers", "pants", "jeans", "skirt", "shorts"],
  shoes: ACCESSORY_SIGNALS.shoes,
  bag: ACCESSORY_SIGNALS.bags,
  accessory: ACCESSORY_SIGNALS.accessories,
};

const FORMALITY_SIGNALS: Record<AiFormality, readonly string[]> = {
  casual: ["casual", "relaxed", "weekend", "denim", "sneakers"],
  smart_casual: ["smart", "polished", "shirt", "midi", "jumpsuit", "blazer"],
  semi_formal: ["semi formal", "occasion", "midi", "dress", "elegant"],
  formal: ["formal", "gown", "evening", "tailored", "suit", "occasion"],
};

const COVERAGE_SIGNALS: Record<AiCoverage, readonly string[]> = {
  standard: [],
  more_coverage: ["midi", "maxi", "sleeve", "long", "high neck"],
  modest: ["modest", "maxi", "long sleeve", "high neck", "full length"],
};

export interface CatalogSourceVariant {
  id: string;
  size: string | null;
  color: string | null;
  colorHex: string | null;
  swatchImageUrl: string | null;
  stock: number;
  price: number | null;
  isActive: boolean;
}

export interface CatalogSourceProduct {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  comparePrice: number | null;
  tags: string;
  fabric: string | null;
  careGuide: string | null;
  isActive: boolean;
  isFeatured: boolean;
  isNew: boolean;
  isTrending: boolean;
  createdAt: Date | string;
  category: { id: string; name: string; slug: string };
  images: Array<{ url: string; alt: string | null; position: number }>;
  variants: CatalogSourceVariant[];
}

export interface CatalogScoringIntent {
  query?: string | null;
  occasion?: AiOccasion | null;
  formality?: AiFormality | null;
  coverage?: AiCoverage | null;
  size?: string | null;
  colors?: string[] | null;
  avoidColors?: string[] | null;
  controlledSignals?: readonly string[];
}

interface CatalogQueryOptions extends CatalogScoringIntent {
  categorySlug?: string | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  saleOnly?: boolean | null;
  excludeIds?: string[];
  sort?: CatalogSearchInput["sort"];
  limit?: number | null;
}

interface RankedCatalogCandidate extends AiCatalogMatch {
  source: CatalogSourceProduct;
  createdAtMs: number;
}

const catalogProductSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  price: true,
  comparePrice: true,
  tags: true,
  fabric: true,
  careGuide: true,
  isActive: true,
  isFeatured: true,
  isNew: true,
  isTrending: true,
  createdAt: true,
  category: { select: { id: true, name: true, slug: true } },
  images: {
    orderBy: { position: "asc" as const },
    take: MAX_TOOL_IMAGES,
    select: { url: true, alt: true, position: true },
  },
  variants: {
    where: { isActive: true, stock: { gt: 0 } },
    orderBy: { createdAt: "asc" as const },
    select: {
      id: true,
      size: true,
      color: true,
      colorHex: true,
      swatchImageUrl: true,
      stock: true,
      price: true,
      isActive: true,
    },
  },
} satisfies Prisma.ProductSelect;

function finiteMoney(value: unknown): number | null {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? roundCatalogMoney(amount) : null;
}

export function roundCatalogMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function effectiveVariantPrice(basePrice: number, variantPrice?: number | null): number {
  const resolved = finiteMoney(variantPrice) ?? finiteMoney(basePrice);
  if (resolved == null) throw new Error("Catalog product has no valid positive price.");
  return resolved;
}

export function canonicalProductPath(slug: string): string {
  const trimmed = slug.trim();
  return `/product/${encodeURIComponent(trimmed)}`;
}

export function normalizeCatalogText(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9+]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function boundedText(value: string | null, maxLength: number): string | null {
  if (!value) return null;
  const normalized = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (!normalized) return null;
  return normalized.length <= maxLength ? normalized : `${normalized.slice(0, maxLength - 1).trimEnd()}…`;
}

function safeImageUrl(value: string | null | undefined): string | null {
  const candidate = value?.trim();
  if (!candidate) return null;
  if (candidate.startsWith("/") && !candidate.startsWith("//")) return candidate;
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function uniqueValues(values: Array<string | null | undefined>): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    const trimmed = value?.trim();
    if (!trimmed) continue;
    const key = normalizeCatalogText(trimmed);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

export function mapCatalogProduct(source: CatalogSourceProduct): AiCatalogProduct | null {
  if (!source.isActive) return null;
  const basePrice = finiteMoney(source.price);
  if (basePrice == null) return null;

  const variants: AiCatalogVariant[] = source.variants
    .filter((variant) => variant.isActive && Number.isInteger(variant.stock) && variant.stock > 0)
    .map((variant) => ({
      id: variant.id,
      size: boundedText(variant.size, 40),
      color: boundedText(variant.color, 80),
      colorHex: /^#[0-9a-f]{6}$/i.test(variant.colorHex ?? "") ? variant.colorHex : null,
      swatchImageUrl: safeImageUrl(variant.swatchImageUrl),
      unitPrice: effectiveVariantPrice(basePrice, variant.price),
      stock: variant.stock,
    }));

  if (variants.length === 0) return null;
  const prices = variants.map((variant) => variant.unitPrice);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const compareAt = finiteMoney(source.comparePrice);
  const validCompareAt = compareAt != null && compareAt > min ? compareAt : null;
  const images = source.images.flatMap((image) => {
    const url = safeImageUrl(image.url);
    return url ? [{ url, alt: boundedText(image.alt, 255) ?? source.name }] : [];
  });
  const badges: AiCatalogProduct["badges"] = [];
  if (source.isNew) badges.push("new");
  if (source.isFeatured) badges.push("featured");
  if (source.isTrending) badges.push("trending");
  if (validCompareAt) badges.push("sale");

  return {
    id: source.id,
    name: boundedText(source.name, 255) ?? "LAMPSI product",
    slug: source.slug,
    canonicalPath: canonicalProductPath(source.slug),
    description: boundedText(source.description, MAX_DESCRIPTION_LENGTH),
    fabric: boundedText(source.fabric, 200),
    careGuide: boundedText(source.careGuide, 500),
    category: {
      id: source.category.id,
      name: boundedText(source.category.name, 255) ?? "Other",
      slug: source.category.slug,
    },
    images,
    price: {
      currency: AI_CATALOG_CURRENCY,
      min,
      max,
      isRange: min !== max,
      compareAt: validCompareAt,
      discountPercent: validCompareAt ? Math.round(((validCompareAt - min) / validCompareAt) * 100) : null,
    },
    inventory: {
      inStock: true,
      totalStock: variants.reduce((total, variant) => total + variant.stock, 0),
      availableSizes: uniqueValues(variants.map((variant) => variant.size)),
      availableColors: uniqueValues(variants.map((variant) => variant.color)),
      variants,
    },
    badges,
  };
}

const QUERY_STOP_WORDS = new Set([
  "a", "an", "and", "around", "for", "find", "help", "i", "in", "me", "my", "of", "on", "or", "show", "some", "the", "to", "under", "want", "with",
]);

function queryTerms(query: string | null | undefined): string[] {
  const normalized = normalizeCatalogText(query);
  if (!normalized) return [];
  const terms = normalized.split(" ").filter((term) => term.length > 1 && !QUERY_STOP_WORDS.has(term));
  return [...new Set(terms)].slice(0, 8);
}

function sourceText(source: CatalogSourceProduct) {
  return {
    name: normalizeCatalogText(source.name),
    category: normalizeCatalogText(`${source.category.name} ${source.category.slug}`),
    tags: normalizeCatalogText(source.tags.replace(/,/g, " ")),
    description: normalizeCatalogText(source.description),
    fabric: normalizeCatalogText(source.fabric),
  };
}

function containsTerm(text: string, term: string): boolean {
  const normalized = normalizeCatalogText(term);
  return Boolean(normalized) && ` ${text} `.includes(` ${normalized} `);
}

function matchingSignals(source: CatalogSourceProduct, signals: readonly string[]): string[] {
  const text = sourceText(source);
  return signals.filter((signal) =>
    containsTerm(text.name, signal)
    || containsTerm(text.category, signal)
    || containsTerm(text.tags, signal)
    || containsTerm(text.description, signal)
    || containsTerm(text.fabric, signal));
}

export function scoreCatalogProduct(
  source: CatalogSourceProduct,
  product: AiCatalogProduct,
  intent: CatalogScoringIntent,
): { score: number; reasons: string[] } {
  const text = sourceText(source);
  let score = 0;
  const reasons: string[] = [];
  const terms = queryTerms(intent.query);

  for (const term of terms) {
    if (containsTerm(text.name, term)) score += 18;
    if (containsTerm(text.category, term)) score += 14;
    if (containsTerm(text.tags, term)) score += 12;
    if (containsTerm(text.description, term)) score += 4;
    if (containsTerm(text.fabric, term)) score += 3;
  }
  if (terms.length > 0 && terms.every((term) => containsTerm(text.name, term))) {
    score += 20;
    reasons.push("Strong name match");
  } else if (terms.length > 0 && score > 0) {
    reasons.push("Matches your search");
  }

  if (intent.occasion) {
    const matches = matchingSignals(source, OCCASION_SIGNALS[intent.occasion]);
    score += Math.min(36, matches.length * 8);
    if (matches.length > 0) reasons.push(`Catalog signals for ${intent.occasion.replace(/_/g, " ")}`);
  }
  if (intent.formality) {
    const matches = matchingSignals(source, FORMALITY_SIGNALS[intent.formality]);
    score += Math.min(18, matches.length * 6);
    if (matches.length > 0) reasons.push(`Matches ${intent.formality.replace(/_/g, " ")} styling`);
  }
  if (intent.coverage && intent.coverage !== "standard") {
    const matches = matchingSignals(source, COVERAGE_SIGNALS[intent.coverage]);
    score += Math.min(18, matches.length * 6);
    if (matches.length > 0) reasons.push("Matches the requested coverage");
  }
  if (intent.controlledSignals?.length) {
    const matches = matchingSignals(source, intent.controlledSignals);
    score += Math.min(42, matches.length * 9);
    if (matches.length > 0) reasons.push("Matches the requested outfit piece");
  }

  const requestedSize = normalizeCatalogText(intent.size);
  if (requestedSize && product.inventory.availableSizes.some((size) => normalizeCatalogText(size) === requestedSize)) {
    score += 16;
    reasons.push(`Available in ${intent.size?.trim()}`);
  }

  const requestedColors = new Set((intent.colors ?? []).map(normalizeCatalogText).filter(Boolean));
  const matchingColors = product.inventory.availableColors.filter((color) => requestedColors.has(normalizeCatalogText(color)));
  if (matchingColors.length > 0) {
    score += 18 + Math.min(8, matchingColors.length * 2);
    reasons.push(`Available in ${matchingColors.slice(0, 2).join(" or ")}`);
  }

  const avoidedColors = new Set((intent.avoidColors ?? []).map(normalizeCatalogText).filter(Boolean));
  if (product.inventory.availableColors.some((color) => avoidedColors.has(normalizeCatalogText(color)))) {
    score -= 1_000;
  }

  if (source.isFeatured) score += 3;
  if (source.isTrending) score += 2;
  if (source.isNew) score += 1;
  return { score, reasons: [...new Set(reasons)].slice(0, 6) };
}

function caseForms(value: string): string[] {
  const normalized = normalizeCatalogText(value);
  if (!normalized) return [];
  const title = normalized.replace(/\b\w/g, (character) => character.toUpperCase());
  return [...new Set([normalized, title])];
}

function textWhereGroup(terms: readonly string[]): Prisma.ProductWhereInput | null {
  const bounded = [...new Set(terms.map(normalizeCatalogText).filter(Boolean))].slice(0, MAX_SIGNAL_TERMS);
  if (bounded.length === 0) return null;
  const OR: Prisma.ProductWhereInput[] = [];
  for (const term of bounded) {
    for (const value of caseForms(term)) {
      OR.push(
        { name: { contains: value } },
        { tags: { contains: value } },
        { description: { contains: value } },
        { fabric: { contains: value } },
        { category: { is: { OR: [{ name: { contains: value } }, { slug: { contains: value } }] } } },
      );
    }
  }
  return { OR };
}

function priceWhere(minPrice?: number | null, maxPrice?: number | null): Prisma.ProductWhereInput | null {
  if (minPrice == null && maxPrice == null) return null;
  const range = {
    ...(minPrice != null ? { gte: minPrice } : {}),
    ...(maxPrice != null ? { lte: maxPrice } : {}),
  };
  return {
    OR: [
      { variants: { some: { isActive: true, stock: { gt: 0 }, price: range } } },
      {
        price: range,
        variants: { some: { isActive: true, stock: { gt: 0 }, price: null } },
      },
    ],
  };
}

function variantWhereForOptions(size?: string | null, colors?: string[] | null): Prisma.ProductWhereInput {
  const sizeForms = size ? caseForms(size) : [];
  const colorForms = (colors ?? []).flatMap(caseForms);
  return {
    variants: {
      some: {
        isActive: true,
        stock: { gt: 0 },
        ...(sizeForms.length > 0 ? { size: { in: sizeForms } } : {}),
        ...(colorForms.length > 0 ? { color: { in: colorForms } } : {}),
      },
    },
  };
}

export function matchingCatalogVariants(
  product: AiCatalogProduct,
  options: Pick<CatalogQueryOptions, "size" | "colors" | "minPrice" | "maxPrice">,
): AiCatalogVariant[] {
  const normalizedSize = normalizeCatalogText(options.size);
  const normalizedColors = new Set((options.colors ?? []).map(normalizeCatalogText).filter(Boolean));
  return product.inventory.variants.filter((variant) =>
    (!normalizedSize || normalizeCatalogText(variant.size) === normalizedSize)
    && (normalizedColors.size === 0 || normalizedColors.has(normalizeCatalogText(variant.color)))
    && (options.minPrice == null || variant.unitPrice >= options.minPrice)
    && (options.maxPrice == null || variant.unitPrice <= options.maxPrice));
}

function productHasMatchingVariant(
  product: AiCatalogProduct,
  options: Pick<CatalogQueryOptions, "size" | "colors" | "minPrice" | "maxPrice">,
): boolean {
  return matchingCatalogVariants(product, options).length > 0;
}

function boundedLimit(limit?: number | null): number {
  if (!Number.isFinite(limit)) return DEFAULT_RESULT_LIMIT;
  return Math.min(MAX_RESULT_LIMIT, Math.max(1, Math.trunc(limit!)));
}

async function loadCatalogSources(options: CatalogQueryOptions): Promise<CatalogSourceProduct[]> {
  const { prisma } = await import("@/lib/prisma");
  const AND: Prisma.ProductWhereInput[] = [variantWhereForOptions(options.size, options.colors)];
  const searchGroup = textWhereGroup([options.query ?? "", ...queryTerms(options.query)]);
  if (searchGroup) AND.push(searchGroup);
  if (options.occasion) {
    const occasionGroup = textWhereGroup(OCCASION_SIGNALS[options.occasion]);
    if (occasionGroup) AND.push(occasionGroup);
  }
  if (options.controlledSignals?.length) {
    const signalGroup = textWhereGroup(options.controlledSignals);
    if (signalGroup) AND.push(signalGroup);
  }
  const priceGroup = priceWhere(options.minPrice, options.maxPrice);
  if (priceGroup) AND.push(priceGroup);

  if (options.categorySlug) {
    const { resolveActiveCategoryScope } = await import("@/lib/categoryData");
    const scope = await resolveActiveCategoryScope(options.categorySlug);
    if (!scope) return [];
    AND.push({ categoryId: { in: scope.categoryIds } });
  }

  const where: Prisma.ProductWhereInput = {
    isActive: true,
    AND,
    ...(options.saleOnly ? { comparePrice: { not: null } } : {}),
    ...(options.excludeIds?.length ? { id: { notIn: options.excludeIds.slice(0, 24) } } : {}),
  };
  const orderBy: Prisma.ProductOrderByWithRelationInput[] = options.sort === "newest"
    ? [{ createdAt: "desc" }]
    : options.sort === "price_asc"
      ? [{ price: "asc" }, { isFeatured: "desc" }, { updatedAt: "desc" }]
      : options.sort === "price_desc"
        ? [{ price: "desc" }, { isFeatured: "desc" }, { updatedAt: "desc" }]
        : [{ isFeatured: "desc" }, { isTrending: "desc" }, { updatedAt: "desc" }];

  const records = await prisma.product.findMany({
    where,
    orderBy,
    take: MAX_CATALOG_CANDIDATES,
    select: catalogProductSelect,
  });
  return records as CatalogSourceProduct[];
}

function rankCatalogSources(
  sources: CatalogSourceProduct[],
  options: CatalogQueryOptions,
): RankedCatalogCandidate[] {
  const candidates = sources.flatMap((source) => {
    const product = mapCatalogProduct(source);
    if (!product) return [];
    if (!productHasMatchingVariant(product, options)) return [];
    if (options.saleOnly && product.price.discountPercent == null) return [];
    const scored = scoreCatalogProduct(source, product, options);
    if (scored.score <= -500) return [];
    return [{
      product,
      score: scored.score,
      reasons: scored.reasons,
      source,
      createdAtMs: new Date(source.createdAt).getTime() || 0,
    }];
  });

  return candidates.sort((left, right) => {
    if (options.sort === "price_asc") return left.product.price.min - right.product.price.min || right.score - left.score;
    if (options.sort === "price_desc") return right.product.price.max - left.product.price.max || right.score - left.score;
    if (options.sort === "newest") return right.createdAtMs - left.createdAtMs || right.score - left.score;
    return right.score - left.score
      || Number(right.source.isFeatured) - Number(left.source.isFeatured)
      || right.createdAtMs - left.createdAtMs
      || left.product.name.localeCompare(right.product.name);
  });
}

async function runCatalogSearch(
  input: CatalogSearchInput,
  scoring: Pick<CatalogScoringIntent, "formality" | "coverage" | "avoidColors" | "controlledSignals"> = {},
): Promise<AiCatalogSearchResult> {
  const options: CatalogQueryOptions = {
    query: input.query?.trim() || null,
    categorySlug: input.categorySlug?.trim() || null,
    size: input.size?.trim() || null,
    colors: input.colors ?? [],
    minPrice: input.minPrice,
    maxPrice: input.maxPrice,
    occasion: input.occasion,
    saleOnly: input.saleOnly ?? false,
    sort: input.sort ?? "relevance",
    limit: input.limit,
    ...scoring,
  };
  const ranked = rankCatalogSources(await loadCatalogSources(options), options);
  const products = ranked.slice(0, boundedLimit(options.limit)).map(({ product, score, reasons }) => ({ product, score, reasons }));
  return {
    products,
    totalReturned: products.length,
    query: options.query ?? null,
    appliedFilters: {
      categorySlug: options.categorySlug ?? null,
      size: options.size ?? null,
      colors: options.colors ?? [],
      minPrice: options.minPrice ?? null,
      maxPrice: options.maxPrice ?? null,
      occasion: options.occasion ?? null,
      saleOnly: Boolean(options.saleOnly),
    },
  };
}

export async function searchCatalogProducts(input: CatalogSearchInput): Promise<AiCatalogSearchResult> {
  return runCatalogSearch(input);
}

async function loadCatalogSourceById(productId: string): Promise<CatalogSourceProduct | null> {
  const { prisma } = await import("@/lib/prisma");
  const record = await prisma.product.findFirst({
    where: {
      id: productId,
      isActive: true,
      variants: { some: { isActive: true, stock: { gt: 0 } } },
    },
    select: catalogProductSelect,
  });
  return record as CatalogSourceProduct | null;
}

export async function getCatalogProduct(productId: string): Promise<AiCatalogProduct | null> {
  const source = await loadCatalogSourceById(productId);
  return source ? mapCatalogProduct(source) : null;
}

export async function getCatalogProductVariants(productId: string): Promise<AiCatalogVariant[]> {
  return (await getCatalogProduct(productId))?.inventory.variants ?? [];
}

export async function checkCatalogInventory(input: {
  productId: string;
  variantId?: string | null;
  size?: string | null;
  color?: string | null;
  quantity: number;
}): Promise<AiInventoryResult> {
  const { prisma } = await import("@/lib/prisma");
  const product = await prisma.product.findFirst({
    where: { id: input.productId, isActive: true },
    select: {
      id: true,
      price: true,
      variants: {
        where: { isActive: true },
        select: {
          id: true,
          size: true,
          color: true,
          colorHex: true,
          swatchImageUrl: true,
          stock: true,
          price: true,
          isActive: true,
        },
      },
    },
  });
  if (!product) {
    return inventoryResult(input, "not_found", null, [], "This product is not available in the active catalog.");
  }

  const available = product.variants
    .filter((variant) => variant.isActive && variant.stock > 0)
    .map((variant) => mapInventoryVariant(Number(product.price), variant));
  const normalizedSize = normalizeCatalogText(input.size);
  const normalizedColor = normalizeCatalogText(input.color);
  const matching = product.variants.filter((variant) => {
    if (input.variantId) return variant.id === input.variantId;
    return (!normalizedSize || normalizeCatalogText(variant.size) === normalizedSize)
      && (!normalizedColor || normalizeCatalogText(variant.color) === normalizedColor);
  });

  if (matching.length === 1) {
    const selected = matching[0];
    if (selected.stock >= input.quantity) {
      return inventoryResult(
        input,
        "available",
        mapInventoryVariant(Number(product.price), selected),
        available,
        "This exact option is currently available.",
      );
    }
    return inventoryResult(input, "unavailable", null, available, "This exact option does not have enough stock.");
  }

  if (input.variantId || (normalizedSize && normalizedColor)) {
    return inventoryResult(input, "unavailable", null, available, "That exact size and colour combination is not available.");
  }
  if (available.length === 0) {
    return inventoryResult(input, "unavailable", null, [], "This product is currently out of stock.");
  }
  return inventoryResult(input, "selection_required", null, available, "Choose one of the available exact options before adding it to the bag.");
}

function mapInventoryVariant(
  basePrice: number,
  variant: CatalogSourceVariant,
): AiCatalogVariant {
  return {
    id: variant.id,
    size: boundedText(variant.size, 40),
    color: boundedText(variant.color, 80),
    colorHex: /^#[0-9a-f]{6}$/i.test(variant.colorHex ?? "") ? variant.colorHex : null,
    swatchImageUrl: safeImageUrl(variant.swatchImageUrl),
    unitPrice: effectiveVariantPrice(basePrice, variant.price),
    stock: variant.stock,
  };
}

function inventoryResult(
  input: { productId: string; quantity: number },
  status: AiInventoryResult["status"],
  variant: AiCatalogVariant | null,
  availableVariants: AiCatalogVariant[],
  message: string,
): AiInventoryResult {
  return {
    status,
    productId: input.productId,
    requestedQuantity: input.quantity,
    variant,
    availableVariants,
    availableSizes: uniqueValues(availableVariants.map((item) => item.size)),
    availableColors: uniqueValues(availableVariants.map((item) => item.color)),
    message,
  };
}

function tagTerms(source: CatalogSourceProduct): string[] {
  return [...new Set([
    ...source.tags.split(","),
    source.category.name,
    source.category.slug,
    ...queryTerms(source.name),
  ].map(normalizeCatalogText).filter((term) => term.length > 1))].slice(0, MAX_SIGNAL_TERMS);
}

function similarityScore(
  anchorSource: CatalogSourceProduct,
  anchor: AiCatalogProduct,
  candidateSource: CatalogSourceProduct,
  candidate: AiCatalogProduct,
): { score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];
  if (candidate.category.id === anchor.category.id) {
    score += 45;
    reasons.push(`Same ${candidate.category.name} category`);
  }
  const anchorTags = new Set(tagTerms(anchorSource));
  const sharedTags = tagTerms(candidateSource).filter((term) => anchorTags.has(term));
  if (sharedTags.length > 0) {
    score += Math.min(36, sharedTags.length * 6);
    reasons.push("Similar catalog style signals");
  }
  const anchorColors = new Set(anchor.inventory.availableColors.map(normalizeCatalogText));
  const sharedColors = candidate.inventory.availableColors.filter((color) => anchorColors.has(normalizeCatalogText(color)));
  if (sharedColors.length > 0) {
    score += Math.min(18, sharedColors.length * 6);
    reasons.push(`Also available in ${sharedColors.slice(0, 2).join(" or ")}`);
  }
  const relativeDifference = Math.abs(candidate.price.min - anchor.price.min) / Math.max(anchor.price.min, 1);
  score += Math.max(0, Math.round(15 * (1 - Math.min(1, relativeDifference))));
  return { score, reasons: reasons.slice(0, 5) };
}

export async function findSimilarCatalogProducts(input: SimilarProductsInput): Promise<AiCatalogMatch[]> {
  const anchorSource = await loadCatalogSourceById(input.productId);
  const anchor = anchorSource ? mapCatalogProduct(anchorSource) : null;
  if (!anchorSource || !anchor) return [];
  const options: CatalogQueryOptions = {
    controlledSignals: tagTerms(anchorSource),
    size: input.size,
    colors: input.colors,
    maxPrice: input.maxPrice,
    excludeIds: [input.productId],
    limit: input.limit,
  };
  const candidates = await loadCatalogSources(options);
  return candidates.flatMap((source) => {
    const product = mapCatalogProduct(source);
    if (!product || !productHasMatchingVariant(product, {
      size: input.size,
      colors: input.colors,
      maxPrice: input.maxPrice,
    })) return [];
    if (input.cheaperOnly && product.price.min >= anchor.price.min) return [];
    const scored = similarityScore(anchorSource, anchor, source, product);
    return [{ product, score: scored.score, reasons: scored.reasons }];
  }).sort((left, right) => right.score - left.score || left.product.price.min - right.product.price.min)
    .slice(0, boundedLimit(input.limit));
}

export async function findCatalogProductsByOccasion(input: OccasionProductsInput): Promise<AiCatalogSearchResult> {
  return runCatalogSearch({
    occasion: input.occasion,
    size: input.size,
    colors: input.colors,
    minPrice: input.minPrice,
    maxPrice: input.maxPrice,
    limit: input.limit,
    sort: "relevance",
  }, {
    formality: input.formality,
    coverage: input.coverage,
  });
}

export async function findCatalogProductsByBudget(input: BudgetProductsInput): Promise<AiCatalogSearchResult> {
  return runCatalogSearch({
    query: input.query,
    categorySlug: input.categorySlug,
    size: input.size,
    colors: input.colors,
    maxPrice: input.budget,
    occasion: input.occasion,
    sort: "price_asc",
    limit: input.limit,
  });
}

export async function findMatchingCatalogAccessories(input: MatchingAccessoriesInput): Promise<AiCatalogMatch[]> {
  const anchorSource = await loadCatalogSourceById(input.anchorProductId);
  const anchor = anchorSource ? mapCatalogProduct(anchorSource) : null;
  if (!anchorSource || !anchor) return [];
  const types = input.types?.length ? input.types : ["shoes", "bags", "accessories"] as AiAccessoryType[];
  const signals = types.flatMap((type) => ACCESSORY_SIGNALS[type]);
  const preferredColors = input.colors?.length ? input.colors : anchor.inventory.availableColors;
  const options: CatalogQueryOptions = {
    controlledSignals: signals,
    colors: preferredColors,
    maxPrice: input.maxPrice,
    excludeIds: [input.anchorProductId],
    limit: input.limit,
  };
  const ranked = rankCatalogSources(await loadCatalogSources(options), options);
  return ranked.slice(0, boundedLimit(input.limit)).map(({ product, score, reasons }) => ({ product, score, reasons }));
}

function requestedSizeForSlot(slot: AiOutfitSlot, input: OutfitBuilderInput): string | null {
  if (slot === "shoes") return input.shoeSize?.trim() || null;
  if (slot === "main" || slot === "top" || slot === "bottom") return input.clothingSize?.trim() || null;
  return null;
}

export function selectOutfitVariant(
  product: AiCatalogProduct,
  requestedSize?: string | null,
  preferredColors: string[] = [],
): AiCatalogVariant | null {
  const size = normalizeCatalogText(requestedSize);
  const colors = new Set(preferredColors.map(normalizeCatalogText).filter(Boolean));
  const matching = product.inventory.variants.filter((variant) =>
    (!size || normalizeCatalogText(variant.size) === size)
    && (colors.size === 0 || colors.has(normalizeCatalogText(variant.color))));
  return matching.length === 1 ? matching[0] : null;
}

function outfitItemFromMatch(
  slot: AiOutfitSlot,
  match: AiCatalogMatch,
  input: OutfitBuilderInput,
): AiOutfitItem {
  const requestedSize = requestedSizeForSlot(slot, input);
  const selectedVariant = selectOutfitVariant(match.product, requestedSize, input.colors ?? []);
  const eligible = match.product.inventory.variants.filter((variant) => {
    const sizeMatches = !requestedSize || normalizeCatalogText(variant.size) === normalizeCatalogText(requestedSize);
    const requestedColors = new Set((input.colors ?? []).map(normalizeCatalogText).filter(Boolean));
    return sizeMatches && (requestedColors.size === 0 || requestedColors.has(normalizeCatalogText(variant.color)));
  });
  const unitPrice = selectedVariant?.unitPrice
    ?? Math.min(...(eligible.length ? eligible : match.product.inventory.variants).map((variant) => variant.unitPrice));
  return {
    slot,
    product: match.product,
    selectedVariant,
    unitPrice,
    priceKind: selectedVariant ? "exact" : "starting",
    requiresSelection: !selectedVariant,
    matchReasons: match.reasons,
  };
}

interface OutfitCombination {
  items: AiOutfitItem[];
  score: number;
  total: number;
}

function betterOutfit(left: OutfitCombination | null, right: OutfitCombination): OutfitCombination {
  if (!left) return right;
  if (right.items.length !== left.items.length) return right.items.length > left.items.length ? right : left;
  if (right.score !== left.score) return right.score > left.score ? right : left;
  return right.total < left.total ? right : left;
}

export function composeOutfitFromMatches(
  input: OutfitBuilderInput,
  candidatesBySlot: Partial<Record<AiOutfitSlot, AiCatalogMatch[]>>,
): AiOutfitResult {
  const slots: AiOutfitSlot[] = input.slots?.length
    ? [...new Set(input.slots)].slice(0, 4)
    : ["main", "shoes", "bag"];
  const budget = input.budgetTotal ?? null;
  let best: OutfitCombination | null = null;

  function visit(index: number, items: AiOutfitItem[], usedIds: Set<string>, score: number, total: number) {
    if (index >= slots.length) {
      best = betterOutfit(best, { items, score, total: roundCatalogMoney(total) });
      return;
    }
    const slot = slots[index];
    const candidates = (candidatesBySlot[slot] ?? []).slice(0, 6);
    for (const match of candidates) {
      if (usedIds.has(match.product.id)) continue;
      const item = outfitItemFromMatch(slot, match, input);
      const nextTotal = roundCatalogMoney(total + item.unitPrice);
      if (budget != null && nextTotal > budget) continue;
      const nextIds = new Set(usedIds);
      nextIds.add(match.product.id);
      visit(index + 1, [...items, item], nextIds, score + match.score, nextTotal);
    }
    // A partial grounded outfit is preferable to inventing a missing catalog item.
    visit(index + 1, items, usedIds, score - 100, total);
  }

  visit(0, [], new Set(), 0, 0);
  const selected: OutfitCombination = best ?? { items: [] as AiOutfitItem[], score: 0, total: 0 };
  const selectedSlots = new Set(selected.items.map((item) => item.slot));
  const missingSlots = slots.filter((slot) => !selectedSlots.has(slot));
  const complete = missingSlots.length === 0;
  const requiresSelection = selected.items.some((item) => item.requiresSelection);
  const exact = complete && !requiresSelection;
  return {
    title: `${input.occasion.replace(/_/g, " ").replace(/\b\w/g, (character) => character.toUpperCase())} Outfit`,
    occasion: input.occasion,
    currency: AI_CATALOG_CURRENCY,
    items: selected.items,
    startingTotal: roundCatalogMoney(selected.total),
    exactTotal: exact ? roundCatalogMoney(selected.total) : null,
    totalKind: exact ? "exact" : "starting",
    requiresSelection,
    requestedBudget: budget,
    withinBudget: budget == null ? null : complete && selected.total <= budget,
    complete,
    missingSlots,
  };
}

export async function buildCatalogOutfit(input: OutfitBuilderInput): Promise<AiOutfitResult> {
  const slots: AiOutfitSlot[] = input.slots?.length
    ? [...new Set(input.slots)].slice(0, 4)
    : ["main", "shoes", "bag"];
  const entries = await Promise.all(slots.map(async (slot) => {
    const size = requestedSizeForSlot(slot, input);
    const options: CatalogQueryOptions = {
      occasion: input.occasion,
      controlledSignals: OUTFIT_SLOT_SIGNALS[slot],
      formality: input.formality,
      coverage: input.coverage,
      size,
      colors: input.colors,
      avoidColors: input.avoidColors,
      maxPrice: input.budgetTotal,
      limit: 6,
    };
    const ranked = rankCatalogSources(await loadCatalogSources(options), options)
      .slice(0, 6)
      .map(({ product, score, reasons }) => ({ product, score, reasons }));
    return [slot, ranked] as const;
  }));
  return composeOutfitFromMatches(input, Object.fromEntries(entries));
}
