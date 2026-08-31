export function redactCustomerMessage(value: string): string {
  return value
    .replace(/([?&]access=)[^&\s)]+/gi, "$1[REDACTED]")
    .replace(/\b(?:\d[ -]*?){13,19}\b/g, "[payment number removed]")
    .replace(/\b(CVV|CVC|OTP|PIN|bank password|mobile money pin)\b(?:\s+(?:code|number|value))?\s*(?:(?:is)\s*|[:=-]\s*)?([A-Za-z0-9][A-Za-z0-9!@#$%^&*._-]{2,})/gi, "$1 [removed]")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

/** Remove contact identifiers that are unnecessary in an outbound staff alert. */
export function redactAiNotificationText(value: string): string {
  return redactCustomerMessage(value)
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email omitted]")
    .replace(/\+?\d[\d()\s-]{7,}\d/g, (candidate) => (
      candidate.replace(/\D/g, "").length >= 10 ? "[phone omitted]" : candidate
    ));
}
