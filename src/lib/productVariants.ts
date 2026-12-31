import type { ProductVariant } from "@/types";

export interface VariantOption {
  value: string;
  available: boolean;
}

function normalized(value: string | null | undefined): string {
  return value?.trim() ?? "";
}

/**
 * Some catalog rows keep several sizes in a single variant, comma-joined —
 * "S, M, L, XL, 2XL, 3XL". The PDP used to render that as one unselectable
 * button, so a shopper could not choose a size at all. Splitting here gives
 * the storefront real choices even before the underlying data is normalised.
 *
 * Colours are never split: a colour name is not a list.
 */
export function sizeTokens(value: string | null | undefined): string[] {
  const raw = normalized(value);
  if (!raw) return [];
  const parts = raw.split(",").flatMap(part => {
    const label = part.trim();
    if (!label) return [];
    const words = label.split(/\s+/);
    // Split only unambiguous apparel lists. "Free size", "UK 10" and
    // numeric ranges are individual labels, not inferred stock.
    return words.every(word => /^(?:X{0,3}S|M|X{0,4}L|[2-9]XL)$/i.test(word)) ? words : [label];
  });
  return [...new Set(parts)];
}

// An undefined result requires a new choice. Null means there is no size.
export function orderSize(variantSize: string | null, selection?: string): string | null | undefined {
  const options = sizeTokens(variantSize);
  const requested = normalized(selection);
  if (!options.length) return requested ? undefined : null;
  if (options.length === 1 && (!requested || requested === normalized(variantSize))) return options[0];
  return options.find(option => option === requested);
}

/**
 * True when a variant offers the given size, either as its whole value or as
 * one entry in a comma-joined list.
 */
function sizeMatches(variantSize: string | null | undefined, size: string): boolean {
  const wanted = normalized(size);
  if (!wanted) return false;
  if (normalized(variantSize) === wanted) return true;
  return sizeTokens(variantSize).some((token) => token === wanted);
}

export function findExactVariant(
  variants: ProductVariant[],
  selection: { size?: string; color?: string }
): ProductVariant | undefined {
  const size = normalized(selection.size);
  const color = normalized(selection.color);

  // Prefer a variant that literally carries this size before falling back to
  // one that lists it among several, so overlapping rows can never silently
  // resolve to the wrong variant.
  const exact = variants.find(
    (variant) =>
      normalized(variant.size) === size &&
      normalized(variant.color) === color
  );
  if (exact) return exact;

  return variants.find(
    (variant) =>
      sizeMatches(variant.size, size) &&
      normalized(variant.color) === color
  );
}

export function purchasableVariants(variants: ProductVariant[]): ProductVariant[] {
  return variants.filter((variant) => variant.stock > 0);
}

export function uniqueVariantValues(
  variants: ProductVariant[],
  field: "size" | "color",
  compatibleWith: { size?: string; color?: string } = {}
): VariantOption[] {
  const values = new Map<string, boolean>();

  for (const variant of variants) {
    if (
      compatibleWith.size &&
      field !== "size" &&
      !sizeMatches(variant.size, compatibleWith.size)
    ) continue;
    if (
      compatibleWith.color &&
      field !== "color" &&
      normalized(variant.color) !== normalized(compatibleWith.color)
    ) continue;

    const raw = normalized(variant[field]);
    if (!raw) continue;

    // Sizes may arrive as a list of several options in one row; colours are
    // always a single value.
    const tokens = field === "size" ? sizeTokens(raw) : [raw];
    for (const token of tokens) {
      values.set(token, Boolean(values.get(token)) || variant.stock > 0);
    }
  }

  return [...values].map(([value, available]) => ({ value, available }));
}

export function resolveDirectQuickAddVariant(
  variants: ProductVariant[]
): ProductVariant | undefined {
  const available = purchasableVariants(variants);
  if (available.length !== 1) return undefined;
  // A lone variant that lists several sizes still needs the shopper to pick
  // one, so it is not a direct-add candidate.
  if (sizeTokens(available[0].size).length > 1) return undefined;
  return available[0];
}

export function canQuickAddSizeDirectly(
  variants: ProductVariant[],
  size: string
): ProductVariant | undefined {
  const matches = purchasableVariants(variants).filter((variant) =>
    sizeMatches(variant.size, size)
  );
  return matches.length === 1 ? matches[0] : undefined;
}
