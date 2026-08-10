export function cartDisplaySubtotal(lines: { unitPrice: number; quantity: number }[]): number {
  return Math.round(lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0) * 100) / 100;
}

export function freeDeliveryProgress(subtotal: number, threshold: number) {
  if (!Number.isFinite(threshold) || threshold <= 0) return null;
  return {
    remaining: Math.max(0, Math.round((threshold - subtotal) * 100) / 100),
    percent: Math.min(100, Math.max(0, (subtotal / threshold) * 100)),
    unlocked: subtotal >= threshold,
  };
}
