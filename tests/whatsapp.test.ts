import test from "node:test";
import assert from "node:assert/strict";
import { normalizeGhanaWhatsAppNumber } from "../src/lib/phone.ts";

test("normalizes local Ghana mobile numbers to international digits", () => {
  assert.equal(normalizeGhanaWhatsAppNumber("0244 123 456"), "233244123456");
  assert.equal(normalizeGhanaWhatsAppNumber("+233 24 412 3456"), "233244123456");
});

test("rejects malformed or non-Ghana numbers", () => {
  assert.equal(normalizeGhanaWhatsAppNumber("12345"), null);
  assert.equal(normalizeGhanaWhatsAppNumber("+1 202 555 0100"), null);
});
