export const GHANA_REGIONS = [
  "Greater Accra", "Ashanti", "Western", "Central", "Eastern", "Northern", "Upper East", "Upper West",
  "Volta", "Bono", "Savannah", "Bono East", "Ahafo", "North East", "Oti", "Western North",
];

// The previous Brong-Ahafo region was split. Preserve old addresses until the
// customer chooses a current region rather than guessing which one applies.
export function addressRegions(region: string) {
  return region && !GHANA_REGIONS.includes(region) ? [region, ...GHANA_REGIONS] : GHANA_REGIONS;
}

export function deliveryAnnouncement<T extends {message: string}>(entry: T, threshold: number, format: (price: number) => string) {
  // Legacy CMS copy advertises different minimums inside and outside Accra.
  if (!/free (?:delivery|shipping)/i.test(entry.message) || !/outside accra/i.test(entry.message)) return entry;
  const message = Number.isFinite(threshold) && threshold > 0
    ? `Free standard delivery on orders of ${format(threshold)} or more`
    : "View delivery options and fees";
  return { ...entry, message, link: "/delivery-policy" };
}

export function regionalEstimates(raw: string): Record<string, string> | null {
  if (!raw) return {};
  try {
    const entries = JSON.parse(raw);
    if (!entries || typeof entries !== "object" || Array.isArray(entries)) return null;
    for (const [region, value] of Object.entries(entries)) {
      if (!GHANA_REGIONS.includes(region) || typeof value !== "string" || value.length > 80) return null;
    }
    return entries;
  } catch {
    return null;
  }
}

export function standardEstimate(region: string, settings: { delivery_regional_estimates: string; delivery_standard_estimate: string }) {
  const local = GHANA_REGIONS.includes(region) && regionalEstimates(settings.delivery_regional_estimates)?.[region]?.trim();
  return { text: local || settings.delivery_standard_estimate, regional: Boolean(local) };
}
