const E164_DIGITS = /^\d{8,15}$/;

/** Returns WhatsApp's digits-only international format without mutating the stored source value. */
export function normalizeWhatsAppNumber(raw: string, defaultCountryCode = "233"): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;

  let international = digits;
  if (trimmed.startsWith("00")) international = digits.slice(2);
  else if (trimmed.startsWith("+") || digits.startsWith(defaultCountryCode)) international = digits;
  else if (digits.startsWith("0")) international = `${defaultCountryCode}${digits.slice(1)}`;

  return E164_DIGITS.test(international) && !international.startsWith("0") ? international : null;
}

export function normalizeGhanaWhatsAppNumber(raw: string): string | null {
  const normalized = normalizeWhatsAppNumber(raw, "233");
  return normalized?.startsWith("233") && normalized.length === 12 ? normalized : null;
}
