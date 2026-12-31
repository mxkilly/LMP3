import test from "node:test";
import assert from "node:assert/strict";
import { cartLineKey } from "../src/lib/cartLine.ts";
import { catalogRequestParams } from "../src/lib/catalogQuery.ts";
import { addressRegions, deliveryAnnouncement, regionalEstimates, standardEstimate } from "../src/lib/deliveryRegions.ts";
import { coverNote } from "../src/lib/lookbook.ts";
import { orderSize, sizeTokens } from "../src/lib/productVariants.ts";
import { invalidSizeMeasurementLabels } from "../src/lib/sizeFinder.ts";
import { collectionMatch, departmentShortcuts, filterStyles, outfitChoices, styleProfile } from "../src/lib/styleEdits.ts";

const dress = {
  id: "dress", name: "Classy denim dress", tags: "", category: { slug: "women" },
  fabric: null, description: null,
  images: [{ id: "cmt98er6j0002l504a6w37jc9", url: "/dress" }],
  variants: [{ color: null, size: "S, M, L, XL, 2XL", stock: 3 }],
};
const filters = { size: "", color: "", within: "", occasion: "", inStock: false };

test("department shortcuts only advertise matching styles and preserve the destination", () => {
  const links = departmentShortcuts(["Black two-piece suit", "Casual shirts", "Evening suit"], ["Shirts"], "/category/men");
  assert.deepEqual(links, [
    { name: "Two pieces", href: "/category/men?within=two%20piece" },
    { name: "Suits", href: "/category/men?within=suit" },
  ]);
  assert.deepEqual(departmentShortcuts([], [], "/category/women"), []);
});

test("multi-word search matches singular names, photo colours and department boundaries", () => {
  const search = (within: string) => filterStyles([dress], { ...filters, within }, coverNote, sizeTokens).matches;
  assert.deepEqual(search("Blue dresses"), [dress]);
  assert.deepEqual(search("women denim"), [dress]);
  assert.deepEqual(search("men denim"), []);
  assert.deepEqual(search("pink dresses"), []);
});

test("collection searches retain category and find photo edits without creating variants", () => {
  const edit = { ...filters, size: "M", color: "Blue", occasion: "Brunch", within: "DRESS denim" };
  const request = catalogRequestParams({ category: "women" }, { ...edit, page: 1, show: 24, sort: "newest", facets: true });
  assert.equal(request.get("category"), "women");
  assert.equal(request.get("occasion"), "Brunch");
  assert.equal(request.get("within"), "DRESS denim");
  const { facets, matches } = filterStyles([dress], edit, coverNote, sizeTokens);
  assert.deepEqual(facets.colors, ["Blue"]);
  assert.deepEqual(matches, [dress]);
  assert.equal(matches[0].variants[0].color, null);
  assert.equal(styleProfile(dress, coverNote("replacement")).tone, undefined);
  assert.deepEqual(styleProfile({ ...dress, tags: "office, photo:red, look:one" }, coverNote(dress.images[0].id)),
    { tone: "Red", occasions: ["Office"], look: "one" });
});

test("size and colour must be available together; named options override photo colours", () => {
  const row = { ...dress, variants: [
    { size: "M L XL XXL", color: "Pink", stock: 1 },
    { size: "M", color: "Green", stock: 0 },
    { size: "S", color: "Green", stock: 1 },
  ] };
  const find = (size: string, color: string) => filterStyles([row], { ...filters, size, color }, coverNote, sizeTokens).matches.length;
  assert.equal(find("M", "Green"), 0);
  assert.equal(find("M", "Blue"), 0);
  assert.equal(find("M", "Pink"), 1);
  assert.equal(find("L", "Pink"), 1);
  assert.equal(find("2XL", "Pink"), 0);
  assert.equal(find("S", "green"), 1);
  const { facets } = filterStyles([row], { ...filters, color: "Green" }, coverNote, sizeTokens);
  assert.deepEqual(facets.sizes, ["S"]);
  assert.deepEqual(facets.colors, ["Green", "Pink"]);
});

test("legacy size lists keep distinct order lines, reject ambiguous choices and preserve labels", () => {
  assert.deepEqual(sizeTokens("Free size, UK 10, 37-42, S, M L XL XXL,,"), ["Free size", "UK 10", "37-42", "S", "M", "L", "XL", "XXL"]);
  assert.deepEqual(invalidSizeMeasurementLabels([{ sizeLabel: "XL" }, { sizeLabel: "XS" }], [{ size: "M L XL" }]), ["XS"]);
  const line = { productId: dress.id, variantId: "shared", size: "M" };
  assert.notEqual(cartLineKey(line), cartLineKey({ ...line, size: "XL" }));
  assert.equal(orderSize("M L XL", line.size), "M");
  assert.equal(orderSize("S,M,L", "S,M,L"), undefined);
  assert.equal(orderSize("S, M, L"), undefined);
  assert.equal(orderSize("S, M, L", "XL"), undefined);
  assert.equal(orderSize("S,", "S"), "S");
  assert.equal(orderSize("37-42", "40"), undefined);
  assert.equal(orderSize(null), null);
});

test("empty departments use relevant products without pulling in children's shoes or men's shoes", () => {
  const item = (name: string, slug: string) => ({ name, tags: "", category: { slug } });
  assert.ok(collectionMatch("ladies-shoes", item("Sling back heel", "women")));
  assert.ok(!collectionMatch("ladies-shoes", item("Shoes", "kids")));
  assert.ok(!collectionMatch("ladies-shoes", item("Men's shoes", "shoes")));
  assert.ok(collectionMatch("two-piece-men", item("Quality Two piece", "men")));
  assert.ok(!collectionMatch("two-piece-men", item("Two piece denim set", "women")));
  assert.ok(!collectionMatch("ladies-bags", item("Baggy jeans", "women")));
});

test("outfits prioritize explicit pairs, avoid duplicates and separate similar dresses", () => {
  const bag = { ...dress, name: "Bag", id: "bag", tags: "Brunch", images: [{ id: "other", url: "/other" }] };
  const paired = { ...bag, id: "paired", tags: "look:indigo" };
  const another = { ...dress, id: "another" };
  const { outfit, similar } = outfitChoices(dress, [dress, bag, another, paired], coverNote);
  assert.deepEqual(outfit.map(item => item.id), ["paired"]);
  assert.deepEqual(similar.map(item => item.id), ["another"]);
});

test("location guidance uses confirmed windows only, and stale regional promotions follow checkout", () => {
  const settings = { delivery_standard_estimate: "General", delivery_regional_estimates: '{"Bono":"Local","Volta":" "}' };
  assert.deepEqual(standardEstimate("Bono", settings), { text: "Local", regional: true });
  assert.deepEqual(standardEstimate("Volta", settings), { text: "General", regional: false });
  assert.equal(standardEstimate("Brong-Ahafo", settings).regional, false);
  assert.ok(addressRegions("Brong-Ahafo").includes("Brong-Ahafo"));
  for (const invalid of ["{", "[]", '{"Unknown":"test"}', '{"Bono":15}', JSON.stringify({ Bono: "x".repeat(81) })]) {
    assert.equal(regionalEstimates(invalid), null);
  }
  const promo = { message: "Free delivery above 3000 outside Accra" };
  assert.equal(deliveryAnnouncement(promo, 999, String).message, "Free standard delivery on orders of 999 or more");
  assert.doesNotMatch(deliveryAnnouncement(promo, 0, String).message, /free/i);
});
