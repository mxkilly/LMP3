// Multiple selected sizes can draw from one shared inventory row.
export type CartLine = { productId: string; variantId?: string; size?: string };

export function cartLineKey(line: CartLine) {
  return JSON.stringify([line.productId, line.variantId, line.size || null]);
}
