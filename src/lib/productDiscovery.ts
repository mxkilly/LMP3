export const PRODUCT_INTERACTION_WEIGHTS = {
  PRODUCT_VIEW: 1,
  PRODUCT_CLICK: 2,
  SIZE_FINDER: 4,
  SHARE: 4,
  WISHLIST_ADD: 6,
  QUICK_ADD: 7,
  ADD_TO_BAG: 8,
  NOTIFY_ME: 9,
} as const;

export type ProductInteractionType = keyof typeof PRODUCT_INTERACTION_WEIGHTS;

export type DiscoveryProduct = {
  id: string;
  categoryId: string;
  tags: string[];
  colors: string[];
  price: number;
  stock: number;
  isActive: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  isNew: boolean;
};

export type DiscoveryInterest = {
  categoryScores?: Record<string, number>;
  tagScores?: Record<string, number>;
  colorScores?: Record<string, number>;
  purchasedProductIds?: string[];
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function startOfUtcInteractionDay(value = new Date()): Date {
  const day = new Date(value);
  day.setUTCHours(0, 0, 0, 0);
  return day;
}

export function productInteractionExpiry(value: Date, authenticated: boolean): Date {
  return new Date(value.getTime() + (authenticated ? 365 : 90) * DAY_MS);
}

function normalized(values: string[]): Set<string> {
  return new Set(values.map((value) => value.trim().toLowerCase()).filter(Boolean));
}

function sharedScore(left: string[], right: string[], perMatch: number, cap: number): number {
  const rightSet = normalized(right);
  const matches = [...normalized(left)].filter((value) => rightSet.has(value)).length;
  return Math.min(matches * perMatch, cap);
}

function interestScore(values: string[], scores: Record<string, number> | undefined, cap: number): number {
  if (!scores) return 0;
  return Math.min(values.reduce((sum, value) => sum + (scores[value.trim().toLowerCase()] ?? 0), 0), cap);
}

function priceProximityScore(anchorPrice: number, candidatePrice: number): number {
  if (anchorPrice <= 0) return 0;
  const relativeDifference = Math.abs(candidatePrice - anchorPrice) / anchorPrice;
  if (relativeDifference >= 0.5) return 0;
  return 12 * (1 - relativeDifference / 0.5);
}

export function rankDiscoveryProducts(input: {
  anchor: DiscoveryProduct;
  candidates: DiscoveryProduct[];
  interest?: DiscoveryInterest;
}): Array<{ product: DiscoveryProduct; score: number }> {
  const purchased = new Set(input.interest?.purchasedProductIds ?? []);
  return input.candidates
    .filter((candidate) => candidate.id !== input.anchor.id && candidate.isActive && candidate.stock > 0)
    .map((candidate) => {
      let score = candidate.categoryId === input.anchor.categoryId ? 40 : 0;
      score += sharedScore(candidate.tags, input.anchor.tags, 6, 24);
      score += sharedScore(candidate.colors, input.anchor.colors, 4, 12);
      score += priceProximityScore(input.anchor.price, candidate.price);
      score += Math.min(input.interest?.categoryScores?.[candidate.categoryId] ?? 0, 24);
      score += interestScore(candidate.tags, input.interest?.tagScores, 18);
      score += interestScore(candidate.colors, input.interest?.colorScores, 12);
      if (purchased.has(candidate.id)) score -= 25;
      if (candidate.isFeatured) score += 3;
      if (candidate.isTrending) score += 4;
      if (candidate.isNew) score += 2;
      return { product: candidate, score: Math.round(score * 10) / 10 };
    })
    .sort((left, right) => right.score - left.score || left.product.id.localeCompare(right.product.id));
}

export type StockOpportunityInput = {
  stock: number;
  views: number;
  clicks: number;
  wishlistAdds: number;
  currentWishlistCount: number;
  notifyMe: number;
  stockNotificationCount: number;
  quickAdds: number;
  addToBags: number;
  shares: number;
  sizeFinderUses: number;
  placedOrderUnits: number;
  recentDemandPoints: number;
  priorDemandPoints: number;
};

export type StockOpportunity = {
  demandPoints: number;
  score: number;
  priority: "HIGH" | "MEDIUM" | "WATCH";
  trendPercent: number | null;
  placedOrderConversionPercent: number;
};

export function calculateStockOpportunity(input: StockOpportunityInput): StockOpportunity {
  const demandPoints =
    input.views * PRODUCT_INTERACTION_WEIGHTS.PRODUCT_VIEW
    + input.clicks * PRODUCT_INTERACTION_WEIGHTS.PRODUCT_CLICK
    + input.sizeFinderUses * PRODUCT_INTERACTION_WEIGHTS.SIZE_FINDER
    + input.shares * PRODUCT_INTERACTION_WEIGHTS.SHARE
    + Math.max(input.wishlistAdds, input.currentWishlistCount) * PRODUCT_INTERACTION_WEIGHTS.WISHLIST_ADD
    + input.quickAdds * PRODUCT_INTERACTION_WEIGHTS.QUICK_ADD
    + input.addToBags * PRODUCT_INTERACTION_WEIGHTS.ADD_TO_BAG
    + Math.max(input.notifyMe, input.stockNotificationCount) * PRODUCT_INTERACTION_WEIGHTS.NOTIFY_ME
    + input.placedOrderUnits * 12;
  const multiplier = input.stock === 0 ? 1.5 : input.stock <= 5 ? 1.25 : 1;
  const score = Math.round((demandPoints / Math.max(1, input.stock)) * multiplier * 10) / 10;
  const trendPercent = input.priorDemandPoints > 0
    ? Math.round(((input.recentDemandPoints - input.priorDemandPoints) / input.priorDemandPoints) * 1000) / 10
    : input.recentDemandPoints > 0 ? 100 : null;
  const placedOrderConversionPercent = input.views > 0
    ? Math.round((input.placedOrderUnits / input.views) * 1000) / 10
    : 0;
  const high = (input.stock === 0 && demandPoints >= 10) || (input.stock <= 5 && demandPoints >= 25);
  const medium = demandPoints >= 15
    || (input.recentDemandPoints >= 8 && (trendPercent ?? 0) >= 25)
    || (input.views >= 10 && placedOrderConversionPercent >= 10);
  return {
    demandPoints,
    score,
    priority: high ? "HIGH" : medium ? "MEDIUM" : "WATCH",
    trendPercent,
    placedOrderConversionPercent,
  };
}
