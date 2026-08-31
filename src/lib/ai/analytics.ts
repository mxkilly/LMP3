export type AiCommerceFunnelCounts = {
  recommendedConversations: number;
  clickedConversations: number;
  addToBagConversations: number;
  checkoutConversations: number;
  completedOrderConversations: number;
  assistedOrders: number;
};

function conversionRate(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || numerator <= 0 || denominator <= 0) return 0;
  return Math.min(100, Math.round((numerator / denominator) * 1_000) / 10);
}

export function buildAiCommerceFunnel(counts: AiCommerceFunnelCounts) {
  return {
    ...counts,
    clickThroughRate: conversionRate(counts.clickedConversations, counts.recommendedConversations),
    addToBagRate: conversionRate(counts.addToBagConversations, counts.recommendedConversations),
    checkoutStartRate: conversionRate(counts.checkoutConversations, counts.addToBagConversations),
    completedOrderRate: conversionRate(counts.completedOrderConversations, counts.checkoutConversations),
  };
}

