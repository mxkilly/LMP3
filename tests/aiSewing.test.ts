import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  AI_CUSTOM_STYLE_TOOL_DEFINITION,
  aiCustomLookArgumentsSchema,
  customLookFromToolResult,
  executeCustomStyleTool,
  parseCustomLookPresentation,
} from "../src/lib/ai/customStyle.ts";

const source = (path: string) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

const validIdea = {
  title: "Regal Ankara column dress",
  occasion: "Wedding",
  silhouette: "A clean column silhouette with movement through the hem",
  neckline: "Soft square neckline",
  sleeveStyle: "Elbow-length sculpted sleeves",
  garmentLength: "Floor-length",
  generalFit: "Gently tailored without a body-tight fit",
  fabricSuitability: "Use the visible Ankara motif as the focal point and let the motif placement guide the panels.",
  liningRecommendation: "Ask the tailor to assess opacity and add a breathable lining if needed.",
  colourCombinations: ["Cobalt and warm gold", "Cream accents"],
  detailIdeas: ["Motif-matched centre panel", "Covered buttons"],
  modestyConsiderations: "Keep the neckline raised and the sleeves at elbow length for more coverage.",
  shoeSuggestions: ["Metallic low heel"],
  bagSuggestions: ["Small structured clutch"],
  accessorySuggestions: ["Simple gold earrings"],
  tailorBrief: "Create a floor-length column dress with a soft square neckline, elbow sleeves and careful motif placement. Confirm all measurements directly with the customer.",
};

test("text-only sewing requests can produce bounded custom ideas without creating catalog records", () => {
  const result = executeCustomStyleTool({ ideas: [validIdea] });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.data.kind, "CUSTOM_STYLE_IDEA");
  assert.equal(result.data.ideas[0]?.title, validIdea.title);
  assert.equal("productId" in result.data.ideas[0], false);
  assert.equal("price" in result.data.ideas[0], false);
  assert.equal("stock" in result.data.ideas[0], false);
  assert.equal(customLookFromToolResult(result)?.ideas.length, 1);
  assert.equal(AI_CUSTOM_STYLE_TOOL_DEFINITION.name, "present_custom_look");
});

test("custom-style arguments reject fake commerce fields, measurement fields and unbounded idea sets", () => {
  for (const forbidden of [
    { productId: "fake-product" },
    { price: 1 },
    { stock: 999 },
    { exactMeasurements: { waist: "28 inches" } },
  ]) {
    assert.equal(aiCustomLookArgumentsSchema.safeParse({ ideas: [{ ...validIdea, ...forbidden }] }).success, false);
  }
  assert.equal(aiCustomLookArgumentsSchema.safeParse({ ideas: [validIdea, validIdea, validIdea, validIdea] }).success, false);
  assert.equal(executeCustomStyleTool({ ideas: [{ ...validIdea, price: 1 }] }).ok, false);
});

test("custom-style free text rejects fake LAMPSI, price, stock and variant claims", () => {
  const adversarialIdeas = [
    { ...validIdea, title: "A genuine LAMPSI catalogue product" },
    { ...validIdea, detailIdeas: ["This design costs $120 and can be ordered today"] },
    { ...validIdea, bagSuggestions: ["Priced at NGN 45,000"] },
    { ...validIdea, title: "Custom dress GH₵500" },
    { ...validIdea, tailorBrief: "Price GH¢500 for the finished garment" },
    { ...validIdea, accessorySuggestions: ["Budget GHC 450"] },
    { ...validIdea, fabricSuitability: "This item is in stock with only 3 left." },
    { ...validIdea, shoeSuggestions: ["Available now in two colour variants"] },
    { ...validIdea, accessorySuggestions: ["Use inventory SKU FAKE-123"] },
    { ...validIdea, bagSuggestions: ["This design is available in black"] },
    { ...validIdea, title: "An official catalogue item" },
  ];

  for (const idea of adversarialIdeas) {
    assert.equal(aiCustomLookArgumentsSchema.safeParse({ ideas: [idea] }).success, false);
    const result = executeCustomStyleTool({ ideas: [idea] });
    assert.deepEqual(result, {
      ok: false,
      tool: "present_custom_look",
      error: { code: "INVALID_ARGUMENTS", message: "That custom style idea could not be presented safely." },
    });
    assert.equal(customLookFromToolResult({
      ok: true,
      tool: "present_custom_look",
      data: { kind: "CUSTOM_STYLE_IDEA", ideas: [idea] },
    }), null);
    assert.equal(parseCustomLookPresentation({ kind: "CUSTOM_STYLE_IDEA", ideas: [idea] }), null);
  }
});

test("custom-style free text rejects unverified exact body and garment measurements", () => {
  const adversarialIdeas = [
    { ...validIdea, generalFit: "Shape the waist to 28 inches." },
    { ...validIdea, garmentLength: "Garment length: 145 cm" },
    { ...validIdea, sleeveStyle: "Use a finished sleeve length of 24 in." },
    { ...validIdea, tailorBrief: "Cut to a 36\" bust and a 30-inch waist." },
    { ...validIdea, modestyConsiderations: "Set the dress length to 140" },
    { ...validIdea, garmentLength: "145" },
  ];

  for (const idea of adversarialIdeas) {
    assert.equal(aiCustomLookArgumentsSchema.safeParse({ ideas: [idea] }).success, false);
    assert.equal(executeCustomStyleTool({ ideas: [idea] }).ok, false);
  }
});

test("semantic validation allows descriptive lengths and ordinary non-measurement numbers", () => {
  const safeIdea = {
    ...validIdea,
    title: "Option 2: Evening column dress",
    garmentLength: "Floor-length with a softly graduated hem",
    sleeveStyle: "Three-quarter (3/4-length) sleeves with 3 covered buttons",
    detailIdeas: ["Use 2 motif-matched panels", "Add 4 small covered buttons"],
    tailorBrief: "Create a floor-length look with three-quarter sleeves and 2 balanced motif panels. Confirm every measurement with the customer.",
  };

  assert.equal(aiCustomLookArgumentsSchema.safeParse({ ideas: [safeIdea] }).success, true);
  assert.equal(executeCustomStyleTool({ ideas: [safeIdea] }).ok, true);
});

test("sewing prompt contract distinguishes creative ideas from grounded LAMPSI products and forbids image inference", async () => {
  const [instructions, customStyle, tools] = await Promise.all([
    source("src/lib/ai/instructions.ts"),
    source("src/lib/ai/customStyle.ts"),
    source("src/lib/ai/tools.ts"),
  ]);
  assert.match(instructions, /identify every such concept as a CUSTOM STYLE IDEA/i);
  assert.match(instructions, /never as a LAMPSI product/i);
  assert.match(instructions, /Only a separate current catalog tool result/i);
  assert.match(instructions, /Do not supply exact garment or body measurements unless the customer explicitly supplied/i);
  assert.match(instructions, /medical condition[\s\S]*exact body measurements[\s\S]*clothing size[\s\S]*other sensitive trait/i);
  assert.match(instructions, /Do not claim exact fabric composition, weight, stretch, opacity or performance/i);
  assert.doesNotMatch(customStyle, /prisma\.|fetch\(|\.order\.(?:create|update)|\.payment\.(?:create|update)/);
  assert.match(tools, /enabled\.has\("styling"\)\) definitions\.push\(AI_CUSTOM_STYLE_TOOL_DEFINITION\)/);
  assert.doesNotMatch(tools, /enabled\.has\("catalog"\)\) definitions\.push\(AI_CUSTOM_STYLE_TOOL_DEFINITION\)/);
});

test("fabric and garment references carry visible-only custom intent without forcing a catalog seed", async () => {
  const [imageAnalysis, chat] = await Promise.all([
    source("src/lib/ai/imageAnalysis.ts"),
    source("src/app/api/ai/chat/route.ts"),
  ]);
  assert.match(imageAnalysis, /requestMode: z\.enum\(\["catalog_match", "custom_style", "general_style"\]\)/);
  assert.match(imageAnalysis, /referenceKind: z\.enum\(\["fabric", "garment", "outfit", "accessory", "mixed", "unclear"\]\)/);
  assert.match(imageAnalysis, /visibleFabricNotes/);
  assert.match(imageAnalysis, /visibleDesignDetails/);
  assert.match(imageAnalysis, /record only visible pattern, colour, texture or drape appearance/i);
  assert.match(imageAnalysis, /return profile\.requestMode !== "custom_style"/);
  assert.match(chat, /if \(shouldSeedCatalogForImage\(profile\)\)[\s\S]*findCatalogMatchesForImage/);
  assert.match(chat, /Drafting custom style ideas from the visible details/);
});

test("customer presentation is explicit, responsive and keeps catalog accessories visually separate", async () => {
  const [assistant, card, productCard, outfitCard, conversation] = await Promise.all([
    source("src/components/ai/AiAssistant.tsx"),
    source("src/components/ai/AiCustomLookCard.tsx"),
    source("src/components/ai/AiProductCard.tsx"),
    source("src/components/ai/AiOutfitCard.tsx"),
    source("src/lib/ai/conversations.ts"),
  ]);
  assert.match(assistant, /payload\.type === "custom_look"/);
  assert.match(assistant, /<AiCustomLookCard/);
  assert.match(card, /Custom style idea · Not a LAMPSI product/);
  assert.match(card, /Try another design/);
  assert.match(card, /Make it more modest/);
  assert.match(card, /Make it more formal/);
  assert.match(card, /Change colour/);
  assert.match(card, /Find matching LAMPSI accessories/);
  assert.match(card, /live LAMPSI catalogue[\s\S]*LAMPSI PRODUCTS/i);
  assert.match(card, /grid-cols-1[\s\S]*sm:grid-cols-2/);
  assert.match(card, /min-h-11/g);
  assert.match(card, /const headingId = useId\(\)/);
  assert.match(card, /aria-labelledby=\{headingId\}/);
  assert.match(productCard, /LAMPSI product · Live catalogue/i);
  assert.match(outfitCard, /LAMPSI catalogue outfit/i);
  assert.match(conversation, /Custom style ideas are untrusted creative suggestions, not catalog products/i);
});
