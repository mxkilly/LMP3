export type CartPreviewItem = { quantity: number };

export function cartPreviewState(
  hydrated: boolean,
  items: CartPreviewItem[]
): "loading" | "empty" | "items" {
  if (!hydrated) return "loading";
  return items.length === 0 ? "empty" : "items";
}

export function customerFirstName(
  customer: { name?: string | null; email?: string | null } | null
): string {
  const name = customer?.name?.trim();
  if (name) return name.split(/\s+/)[0] ?? "";
  return customer?.email?.split("@")[0]?.trim() ?? "";
}
