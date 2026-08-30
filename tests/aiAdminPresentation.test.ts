import assert from "node:assert/strict";
import test from "node:test";
import { parseAiAdminMessagePresentation } from "../src/lib/ai/adminPresentation.ts";

const product = {
  id: "cmproduct123",
  name: "Adwoa Occasion Dress",
  slug: "adwoa-occasion-dress",
  canonicalPath: "/product/adwoa-occasion-dress",
  price: { currency: "GHS", min: 420, max: 460, isRange: true },
  inventory: { availableSizes: ["M", "L"], availableColors: ["Gold"] },
};

test("Admin AI presentation parser keeps only allowlisted product, outfit and tool summaries", () => {
  const parsed = parseAiAdminMessagePresentation(JSON.stringify({
    products: [{ ...product, internalSku: "SECRET-SKU", costPrice: 2 }],
    outfit: {
      title: "Wedding guest edit",
      occasion: "wedding_guest",
      currency: "GHS",
      startingTotal: 420,
      exactTotal: null,
      totalKind: "starting",
      requiresSelection: true,
      withinBudget: true,
      items: [{ slot: "main", product, unitPrice: 420, priceKind: "starting", requiresSelection: true, matchReasons: ["hidden"] }],
    },
    customLook: {
      kind: "CUSTOM_STYLE_IDEA",
      ideas: [{
        title: "Sculpted Ankara column",
        occasion: "Wedding",
        silhouette: "Column",
        neckline: "Square",
        sleeveStyle: "Elbow sleeve",
        garmentLength: "Floor-length",
        generalFit: "Gently tailored",
        fabricSuitability: "Use the visible motif as the focal point.",
        liningRecommendation: "Verify opacity and line if needed.",
        colourCombinations: ["Blue and gold"],
        detailIdeas: ["Motif-matched panels"],
        modestyConsiderations: "Raised neckline",
        shoeSuggestions: ["Gold low heel"],
        bagSuggestions: ["Structured clutch"],
        accessorySuggestions: ["Simple earrings"],
        tailorBrief: "Confirm measurements directly with the customer before cutting.",
      }],
    },
    tools: [{ name: "search_products", ok: true }, { name: "present_custom_look", ok: true }, { name: "unknown_internal_tool", ok: true }],
    reasoning: "must never render",
    systemPrompt: "must never render",
  }));

  assert.ok(parsed);
  assert.deepEqual(parsed.products[0], {
    id: product.id,
    name: product.name,
    slug: product.slug,
    currency: "GHS",
    minPrice: 420,
    maxPrice: 460,
    isRange: true,
    availableSizes: ["M", "L"],
    availableColors: ["Gold"],
  });
  assert.equal(parsed.outfit?.items[0]?.product.name, product.name);
  assert.equal(parsed.customLook?.kind, "CUSTOM_STYLE_IDEA");
  assert.equal(parsed.customLook?.ideas[0]?.title, "Sculpted Ankara column");
  assert.deepEqual(parsed.tools, [
    { label: "Searched the live catalogue", ok: true },
    { label: "Drafted a custom sewing brief", ok: true },
  ]);
  assert.equal("reasoning" in parsed, false);
  assert.equal("systemPrompt" in parsed, false);
});

test("Admin AI presentation parser ignores malformed, oversized and unrelated metadata", () => {
  assert.equal(parseAiAdminMessagePresentation("not-json"), null);
  assert.equal(parseAiAdminMessagePresentation(JSON.stringify({ handoffId: "abc", status: "OPEN" })), null);
  assert.equal(parseAiAdminMessagePresentation("x".repeat(60_001)), null);
});
