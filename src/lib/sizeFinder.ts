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

export function genericSizeFinderSupported(categoryPath: string[]): boolean {
  return !categoryPath.some((value) => /\b(?:bra|lingerie|underwear|intimates?)\b/i.test(value));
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

export function invalidSizeMeasurementLabels(
  measurements: ProductSizeMeasurementInput[],
  variants: VariantSizeInput[],
): string[] {
  const variantSizes = new Set(variants.map((variant) => normalizedSize(variant.size)).filter(Boolean));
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
