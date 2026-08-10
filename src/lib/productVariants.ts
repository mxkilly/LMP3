import type { ProductVariant } from "@/types";

export interface VariantOption {
  value: string;
  available: boolean;
}

function normalized(value: string | null | undefined): string {
  return value?.trim() ?? "";
}

export function findExactVariant(
  variants: ProductVariant[],
  selection: { size?: string; color?: string }
): ProductVariant | undefined {
  const size = normalized(selection.size);
  const color = normalized(selection.color);

  return variants.find(
    (variant) =>
      normalized(variant.size) === size &&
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
      normalized(variant.size) !== normalized(compatibleWith.size)
    ) continue;
    if (
      compatibleWith.color &&
      field !== "color" &&
      normalized(variant.color) !== normalized(compatibleWith.color)
    ) continue;

    const value = normalized(variant[field]);
    if (!value) continue;
    values.set(value, Boolean(values.get(value)) || variant.stock > 0);
  }

  return [...values].map(([value, available]) => ({ value, available }));
}

export function resolveDirectQuickAddVariant(
  variants: ProductVariant[]
): ProductVariant | undefined {
  const available = purchasableVariants(variants);
  return available.length === 1 ? available[0] : undefined;
}

export function canQuickAddSizeDirectly(
  variants: ProductVariant[],
  size: string
): ProductVariant | undefined {
  const matches = purchasableVariants(variants).filter(
    (variant) => normalized(variant.size) === normalized(size)
  );
  return matches.length === 1 ? matches[0] : undefined;
}
