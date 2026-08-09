import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateDeliveryFee,
  calculateDiscount,
  canCustomerRequestCancellation,
  canCustomerRequestReturn,
  canTransitionOrder,
  canTransitionPayment,
  normalizeVariantOptionKey,
  roundMoney,
} from "../src/lib/commerceRules.ts";


test("standard delivery becomes free at the configured merchandise threshold", () => {
  assert.equal(calculateDeliveryFee({ subtotal: 299.99, deliveryMethod: "standard", standardFee: 25, expressFee: 50, pickupFee: 0, freeDeliveryThreshold: 300 }), 25);
  assert.equal(calculateDeliveryFee({ subtotal: 300, deliveryMethod: "standard", standardFee: 25, expressFee: 50, pickupFee: 0, freeDeliveryThreshold: 300 }), 0);
});

test("free standard delivery never silently makes express delivery free", () => {
  assert.equal(calculateDeliveryFee({ subtotal: 500, deliveryMethod: "express", standardFee: 25, expressFee: 50, pickupFee: 0, freeDeliveryThreshold: 300 }), 50);
});

test("a zero threshold disables the free-delivery promotion", () => {
  assert.equal(calculateDeliveryFee({ subtotal: 500, deliveryMethod: "standard", standardFee: 25, expressFee: 50, pickupFee: 0, freeDeliveryThreshold: 0 }), 25);
});

test("discounts are rounded and cannot exceed merchandise subtotal", () => {
  assert.equal(calculateDiscount({ type: "PERCENTAGE", value: 10, subtotal: 99.99 }), 10);
  assert.equal(calculateDiscount({ type: "FIXED", value: 200, subtotal: 100 }), 100);
  assert.equal(calculateDiscount({ type: "FIXED", value: -20, subtotal: 100 }), 0);
});

test("money is consistently rounded to two decimals", () => {
  assert.equal(roundMoney(0.1 + 0.2), 0.3);
  assert.equal(roundMoney(25.555), 25.56);
});

test("only valid order and payment transitions are accepted", () => {
  assert.equal(canTransitionOrder("PENDING", "PROCESSING"), true);
  assert.equal(canTransitionOrder("DELIVERED", "CANCELLED"), false);
  assert.equal(canTransitionPayment("PENDING", "PAID"), true);
  assert.equal(canTransitionPayment("PAID", "REFUND_PENDING"), true);
  assert.equal(canTransitionPayment("REFUND_PENDING", "REFUNDED"), true);
  assert.equal(canTransitionPayment("PAID", "REFUNDED"), false);
  assert.equal(canTransitionPayment("REFUNDED", "PAID"), false);
});

test("variant option keys are case- and whitespace-normalized", () => {
  assert.equal(normalizeVariantOptionKey(" XL ", "Black "), "xl|black");
  assert.equal(normalizeVariantOptionKey(null, undefined), "_|_");
});

test("customer service requests respect order lifecycle", () => {
  assert.equal(canCustomerRequestCancellation("PROCESSING"), true);
  assert.equal(canCustomerRequestCancellation("SHIPPED"), false);
  assert.equal(canCustomerRequestReturn("DELIVERED"), true);
  assert.equal(canCustomerRequestReturn("PROCESSING"), false);
});
