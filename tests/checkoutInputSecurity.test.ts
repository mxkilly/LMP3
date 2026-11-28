import assert from "node:assert/strict";
import test from "node:test";
import { z } from "zod";
import { boundedCheckoutItems, MAX_CHECKOUT_LINES } from "../src/lib/checkoutInput.ts";

test("checkout schema keeps a semantic maximum of 100 cart lines", () => {
  const schema = boundedCheckoutItems(z.object({ productId: z.string() }));
  const allowed = Array.from({ length: 100 }, (_, index) => ({ productId: `product-${index}` }));
  const oversized = [...allowed, { productId: "product-100" }];

  assert.equal(MAX_CHECKOUT_LINES, 100);
  assert.equal(schema.safeParse(allowed).success, true);
  const result = schema.safeParse(oversized);
  assert.equal(result.success, false);
  if (!result.success) assert.match(result.error.issues[0]?.message ?? "", /at most 100 items/i);
});
