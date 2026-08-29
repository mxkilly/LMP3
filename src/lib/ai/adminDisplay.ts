const ADMIN_DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-GH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Accra",
});

const ADMIN_DATE_FORMATTER = new Intl.DateTimeFormat("en-GH", {
  dateStyle: "medium",
  timeZone: "Africa/Accra",
});

export function formatAiAdminDate(value: Date | string, withTime = true): string {
  return (withTime ? ADMIN_DATE_TIME_FORMATTER : ADMIN_DATE_FORMATTER).format(new Date(value));
}

export function truncateAiText(value: string, length = 120): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length > length ? `${normalized.slice(0, length - 1)}…` : normalized;
}
