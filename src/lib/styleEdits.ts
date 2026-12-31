export const OCCASIONS = ["Office", "Weekend", "Brunch", "Occasion"] as const;
export const EDIT_TITLES: Record<string, string> = {
  Office: "Workwear", Weekend: "Off duty", Brunch: "Brunch", Occasion: "Evening",
};
export const COLOUR_SWATCHES: Record<string, string> = {
  Black: "#171717", White: "#fff", Grey: "#999", Cream: "#f5edd8", Beige: "#d6b99b",
  Brown: "#805339", Gold: "#bc9246", Yellow: "#f4cf40", Orange: "#d86426", Red: "#c92531",
  Burgundy: "#6e1831", Pink: "#efa0bf", Purple: "#956ab8", Blue: "#4164a6", Teal: "#168884",
  Green: "#397151", Multicolour: "linear-gradient(135deg,#c54978 33%,#edc478 33% 66%,#447e93 66%)",
};

export type StyleSource = { name: string; tags: string; category: { slug: string } };
type Cover = { tone: string; occasion: string; look?: string };
export function styleProfile(product: StyleSource, cover?: Cover) {
  const tags = product.tags.split(",").map(tag => tag.trim().toLowerCase());
  const occasions = OCCASIONS.filter(value => tags.includes(value.toLowerCase()));
  const tone = Object.keys(COLOUR_SWATCHES).find(value => tags.includes(`photo:${value.toLowerCase()}`));
  const look = tags.find(tag => /^look:[a-z0-9-]+$/.test(tag))?.slice(5);
  return {
    tone: tone || cover?.tone,
    occasions: occasions.length ? occasions : cover?.occasion ? [cover.occasion] : [],
    look: look || cover?.look,
  };
}

export function styleGroup(product: StyleSource) {
  const text = product.name.toLowerCase();
  const department = product.category.slug;
  if (department.startsWith("kids") || department === "ankara" || /(?:^|-)fabric$/.test(department)) return "";
  if (/\b(?:handbags?|bags?|purses?)\b/.test(text) || department === "bags") return "bags";
  if (/\b(?:heels?|sandals?|shoes?|slippers?|footwear)\b/.test(text) || department.endsWith("shoes")) return "shoes";
  if (/\b(?:wristwatches|watches|watch|g-shocks?)\b/.test(text)) return "watches";
  if (/\b(?:two[ -]piece|sets?)\b/.test(text)) return department.startsWith("men") ? "men-sets" : "sets";
  if (/\b(?:dress(?:es)?|gowns?|jumpsuits?|rompers?)\b/.test(text) || department.endsWith("dresses-2")) return "dresses";
  if (/\b(?:skirts?|jeans|trousers|pants|leggings)\b/.test(text) || department.endsWith("-trousers")) return "bottoms";
  if (/\b(?:shirts?|polo|long sleeves?)\b/.test(text)) return "shirts";
  if (/\b(?:tops?|tees?|sweaters?)\b/.test(text)) return "tops";
  if (/\bsuits?\b/.test(text)) return "suits";
  return "";
}

export const COLLECTIONS: Record<string, string> = {
  "ladies-bags": "bags", "ladies-shoes": "shoes", shirts: "shirts", "two-piece-men": "men-sets",
};

export function collectionMatch(slug: string, item: StyleSource) {
  if (slug.startsWith("ladies-") && (/^men(?:-|$)/.test(item.category.slug) || /\b(?:men|boys?)\b/i.test(item.name))) return false;
  return styleGroup(item) === COLLECTIONS[slug];
}

export type StyleVariant = { size: string | null; color: string | null; stock: number };
export type StyleFilter = { size: string; color: string; occasion: string; within: string; inStock: boolean };
export type StyleFacets = { colors: string[]; sizes: string[]; occasions: { label: string; image?: string }[] };

// Use the same words in previews, search results and collection refinements.
const fashionTerms = new Map(Object.entries({
  dresses: "dress", heels: "heel", shirts: "shirt", tops: "top", shoes: "shoe",
  bags: "bag", suits: "suit", sets: "set", watches: "watch", skirts: "skirt",
  sandals: "sandal", colours: "colour", jumpsuits: "jumpsuit", pieces: "piece",
}));

export function styleWords(text: string) {
  return text.toLowerCase().split(/[\s-]+/).filter(Boolean).map(word => fashionTerms.get(word) ?? word);
}

const styleShortcuts = [
  ["Denim", "denim"], ["Two pieces", "two piece"], ["Skirts", "skirt"], ["Heels", "heel"],
  ["Shirts", "shirt"], ["Suits", "suit"], ["Watches", "watch"], ["Polo", "polo"],
  ["Jeans", "jeans"], ["Sandals", "sandal"], ["Footwear", "footwear"], ["Silk", "silk"],
  ["Senator", "senator"], ["Woven bags", "woven"], ["Travel bags", "travel"],
];

export function departmentShortcuts(names: string[], existing: string[], href: string) {
  const text = names.map(name => name.toLowerCase().replaceAll("-", " "));
  return styleShortcuts.flatMap(([name, term]) => {
    if (existing.some(label => label.toLowerCase() === name.toLowerCase())) return [];
    if (!text.some(value => value.includes(term))) return [];
    return [{ name, href: `${href}${href.includes("?") ? "&" : "?"}within=${encodeURIComponent(term)}` }];
  }).slice(0, Math.max(0, 6 - existing.length));
}

export function filterStyles<T extends StyleSource & {
  variants: StyleVariant[]; fabric: string | null; description: string | null;
  images: { id: string; url: string }[];
}>(rows: T[], filter: StyleFilter, note: (id?: string) => Cover | undefined, sizesFor: (size: string | null) => string[]) {
  const colors = new Set<string>();
  const sizes = new Set<string>();
  const occasions = new Map<string, string | undefined>();
  const words = styleWords(filter.within);
  const wantedColor = filter.color.toLowerCase();
  const matches = rows.filter(row => {
    const photo = row.images[0];
    const profile = styleProfile(row, note(photo?.id));
    const available = row.variants.filter(v => v.stock > 0);
    // A photographed tone is a browsing aid only. Never substitute it for a named variant.
    const tone = row.variants.some(v => v.color?.trim()) ? undefined : profile.tone;
    if (words.length) {
      const text = [row.name, row.category.slug.replaceAll("-", " "), row.fabric, row.description, row.tags, tone, ...profile.occasions,
        ...profile.occasions.map(label => EDIT_TITLES[label]), ...available.map(v => v.color)].join(" ").toLowerCase();
      if (!words.every(word => word === "men" ? /\bmen\b/.test(text) : text.includes(word))) return false;
    }
    // Each facet honours the other selections, so a chosen colour exposes
    // only its in-stock sizes, while alternate colours remain discoverable.
    const occasionMatch = !filter.occasion || profile.occasions.includes(filter.occasion);
    let variantMatch = !filter.inStock && !filter.size && !wantedColor;
    for (const v of available) {
      const color = v.color?.trim() || tone;
      const colorMatch = !wantedColor || color?.toLowerCase() === wantedColor;
      let sizeMatch = !filter.size;
      for (const size of sizesFor(v.size)) {
        if (size === filter.size) sizeMatch = true;
        if (occasionMatch && colorMatch) sizes.add(size);
      }
      if (occasionMatch && sizeMatch && color) colors.add(color);
      if (sizeMatch && colorMatch) variantMatch = true;
    }
    if (!variantMatch) return false;
    for (const label of profile.occasions) {
      if (!occasions.get(label)) occasions.set(label, photo?.url);
    }
    return occasionMatch;
  });
  const facets: StyleFacets = {
    colors: [...colors].sort(),
    sizes: [...sizes].sort((a, b) => a.localeCompare(b, "en", { numeric: true })),
    occasions: OCCASIONS.filter(label => occasions.has(label)).map(label => ({ label, image: occasions.get(label) })),
  };
  return { matches, facets };
}

// Input order is the existing consent-aware ranking. Keep one of each
// complementary piece before filling the remaining slots with alternatives.
export function outfitChoices<T extends StyleSource & { id: string; images: { id: string }[] }>(
  anchor: T, ranked: T[], note: (id?: string) => Cover | undefined,
) {
  const group = styleGroup(anchor);
  const profile = styleProfile(anchor, note(anchor.images[0]?.id));
  const anchorOccasions = new Set(profile.occasions);
  const audience = (p: T) => p.category.slug.split("-")[0];
  const first = new Map<string, T>();
  const other: T[] = [];
  const similar: T[] = [];
  for (const item of ranked) {
    if (item.id === anchor.id || !item.images.length) continue;
    const kind = styleGroup(item);
    const sameDepartment = item.category.slug === anchor.category.slug && !["women", "men", "kids"].includes(item.category.slug);
    if (kind === group && (kind || sameDepartment)) {
      if (audience(item) === audience(anchor) || ["bags", "shoes"].includes(kind)) similar.push(item);
      continue;
    }
    const candidate = styleProfile(item, note(item.images[0].id));
    const curated = profile.look && profile.look === candidate.look;
    const accessory = ["bags", "shoes"].includes(kind) && audience(item) !== "men";
    const separates = (group === "bottoms" && ["tops", "shirts"].includes(kind)) ||
      (kind === "bottoms" && ["tops", "shirts"].includes(group));
    const shared = candidate.occasions.some(value => anchorOccasions.has(value));
    if (curated || (group && shared && ((accessory && ["women", "curve"].includes(audience(anchor))) ||
        (kind === "watches" && audience(anchor) === "men") ||
        (separates && audience(anchor) === audience(item))))) {
      if (curated && !first.has(kind || item.id)) first.set(kind || item.id, item);
      else other.push(item);
    }
  }
  for (const item of other) if (!first.has(styleGroup(item))) first.set(styleGroup(item), item);
  return { outfit: [...first.values()].slice(0, 4), similar: similar.slice(0, 6) };
}
