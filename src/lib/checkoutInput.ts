import { z } from "zod";

export const MAX_CHECKOUT_LINES = 100;

export function boundedCheckoutItems<T extends z.ZodTypeAny>(itemSchema: T) {
  return z
    .array(itemSchema)
    .min(1, "Cart cannot be empty")
    .max(MAX_CHECKOUT_LINES, `Cart can contain at most ${MAX_CHECKOUT_LINES} items`);
}
