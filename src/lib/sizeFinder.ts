import { sizeTokens } from "./productVariants.ts";

export type FitPreference = "fitted" | "regular" | "relaxed";
export type SizeBodyField = "chestCm" | "bustCm" | "waistCm" | "hipsCm";

export type ProductSizeMeasurementInput = {
  sizeLabel: string;
  chestCm?: number | null;
  bustCm?: number | null;
  underbustCm?: number | null;
  waistCm?: number | null;
  hipsCm?: number | null;
  garmentLengthCm?: number | null;
  inseamCm?: number | null;
};

export type SizeFinderResult = {
  status: "recommended" | "insufficient" | "no-match";
  bestMatch: string | null;
  relaxedAlternative: string | null;
  comparedFields: number;
  confidence: "limited" | "moderate" | "high" | null;
};

type VariantSizeInput = { size?: string | null };

const GIRTH_FIELDS: SizeBodyField[] = ["chestCm", "bustCm", "waistCm", "hipsCm"];
const TARGET_EASE_CM: Record<FitPreference, number> = { fitted: 2, regular: 6, relaxed: 10 };

function usable(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 300;
}

/**
 * Worn on the body, but nothing a chest/waist/hip number can size. A watch,
 * a bag and a shoe have no garment girth, so the finder would produce a
 * recommendation it cannot stand behind. These win over every other signal.
 *
 * `\b` matters here: it keeps "baggy jeans" out of the `bag` branch.
 */
const SIZE_FINDER_ACCESSORY =
  /\b(?:wrist[\s-]?watch(?:es)?|g[\s-]?shocks?|clock|clocks|bag|bags|purse|handbag|wallet|shoe|shoes|footwear|heel|heels|sandal|sandals|slipper|slippers|flip[\s-]?flops?|headband|headbands|belt|belts|jewellery|jewelry|necklace|necklaces|earring|earrings|bracelet|bracelets|brooch|cap|caps|hat|hats|sock|socks|sunglasses|spectacles|glasses|tie|ties|scarf|scarves|perfume|fragrance|lingerie|underwear|intimates?|bras?)\b/i;

/** Named garments the finder can meaningfully size. */
const SIZE_FINDER_APPAREL =
  /\b(?:dress|dresses|gown|gowns|shirt|shirts|tee|tees|t-shirt|t-shirts|polo|blouse|top|tops|trouser|trousers|pant|pants|jean|jeans|skirt|skirts|jacket|jackets|hackett|coat|coats|suit|suits|two piece|ankara|knit|knitted|sweater|sweaters|hoodie|cardigan|romper|jumpsuit|legging|leggings|short|shorts|senator|boubou|kurta|outfit|outfits)\b/i;

/**
 * Broad apparel departments. The catalog files most product directly under
 * "Men", "Women", "Kids" or "Curve+" with no garment subcategory, so those
 * buckets count as apparel — the accessory check above has already run and
 * is what keeps watches and heels out of them.
 */
const SIZE_FINDER_DEPARTMENT =
  /\b(?:mens?|men's|wom[ae]n'?s?|ladies?|kids?|children'?s?|child|curve\+?|streetwear|ankara|apparel|clothing|fashion|unisex)\b/i;

/**
 * Decide whether "Find Your Size" belongs on a product.
 *
 * Both the category path and the product name are read, because the catalog
 * puts watches and heels directly under "Men" and "Women" alongside genuine
 * garments — neither signal is sufficient alone. Accessories are rejected
 * first and unconditionally; everything else must name a garment or sit in an
 * apparel department. Uncategorised products are unsupported rather than
 * guessed at.
 */
export function genericSizeFinderSupported(categoryPath: string[], productName = ""): boolean {
  const text = [...categoryPath, productName].join(" / ").trim();
  if (!text) return false;
  if (SIZE_FINDER_ACCESSORY.test(text)) return false;
  return SIZE_FINDER_APPAREL.test(text) || SIZE_FINDER_DEPARTMENT.test(text);
}

function normalizedSize(value: string | null | undefined): string {
  return value?.trim().toLowerCase() ?? "";
}

export function availableSizeMeasurements(
  measurements: ProductSizeMeasurementInput[],
  availableSizes: string[],
): ProductSizeMeasurementInput[] {
  const allowed = new Set(availableSizes.map(normalizedSize).filter(Boolean));
  return measurements.filter((row) => allowed.has(normalizedSize(row.sizeLabel)));
}

/** Show the finder only when a purchasable size has a usable garment girth. */
export function hasSizeFinderMeasurements(
  measurements: ProductSizeMeasurementInput[],
  availableSizes: string[],
): boolean {
  return availableSizeMeasurements(measurements, availableSizes)
    .some((row) => GIRTH_FIELDS.some((field) => usable(row[field])));
}

export function invalidSizeMeasurementLabels(
  measurements: ProductSizeMeasurementInput[],
  variants: VariantSizeInput[],
): string[] {
  // Older catalog variants can store "S, M, L" in one row. The storefront
  // already treats these as separate sizes, so Admin must accept measurements
  // for each individual size instead of requiring the joined string.
  const variantSizes = new Set(
    variants.flatMap((variant) => sizeTokens(variant.size).map(normalizedSize)),
  );
  return measurements
    .map((row) => row.sizeLabel.trim())
    .filter((label) => !variantSizes.has(normalizedSize(label)));
}

export function recommendProductSize(input: {
  measurements: ProductSizeMeasurementInput[];
  body: Partial<Record<SizeBodyField, number>>;
  fitPreference: FitPreference;
  usualSize?: string;
  availableSizes?: string[];
}): SizeFinderResult {
  const measurements = input.availableSizes
    ? availableSizeMeasurements(input.measurements, input.availableSizes)
    : input.measurements;
  const comparableFields = GIRTH_FIELDS.filter((field) =>
    usable(input.body[field]) && measurements.some((row) => usable(row[field])),
  );
  const empty: SizeFinderResult = {
    status: "insufficient",
    bestMatch: null,
    relaxedAlternative: null,
    comparedFields: 0,
    confidence: null,
  };
  if (!measurements.length || !comparableFields.length) return empty;

  const targetEase = TARGET_EASE_CM[input.fitPreference];
  const eligible = measurements.flatMap((row, index) => {
    if (!row.sizeLabel.trim()) return [];
    if (!comparableFields.every((field) => usable(row[field]))) return [];
    const fits = comparableFields.every((field) => row[field]! >= input.body[field]! + targetEase);
    if (!fits) return [];
    const score = comparableFields.reduce(
      (sum, field) => sum + Math.abs((row[field]! - input.body[field]!) - targetEase),
      0,
    );
    return [{ row, index, score }];
  });

  if (!eligible.length) {
    return { ...empty, status: "no-match", comparedFields: comparableFields.length };
  }

  eligible.sort((left, right) => {
    const scoreDifference = left.score - right.score;
    if (scoreDifference) return scoreDifference;
    const usual = input.usualSize?.trim().toLowerCase();
    if (usual) {
      if (left.row.sizeLabel.trim().toLowerCase() === usual) return -1;
      if (right.row.sizeLabel.trim().toLowerCase() === usual) return 1;
    }
    return left.index - right.index;
  });
  const best = eligible[0];
  const nextLarger = eligible
    .filter((candidate) => candidate.index > best.index)
    .sort((left, right) => left.index - right.index)[0];
  const confidence = comparableFields.length >= 3 ? "high" : comparableFields.length === 2 ? "moderate" : "limited";

  return {
    status: "recommended",
    bestMatch: best.row.sizeLabel,
    relaxedAlternative: nextLarger?.row.sizeLabel ?? null,
    comparedFields: comparableFields.length,
    confidence,
  };
}
