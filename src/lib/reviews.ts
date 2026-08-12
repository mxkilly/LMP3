export const REVIEW_FIT_OPTIONS = [
  { value: "RUNS_SMALL", label: "Runs small" },
  { value: "TRUE_TO_SIZE", label: "True to size" },
  { value: "RUNS_LARGE", label: "Runs large" },
] as const;

export const REVIEW_SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "helpful", label: "Most helpful" },
  { value: "highest", label: "Highest rated" },
  { value: "lowest", label: "Lowest rated" },
] as const;

export type ReviewFit = (typeof REVIEW_FIT_OPTIONS)[number]["value"];
export type ReviewSort = (typeof REVIEW_SORT_OPTIONS)[number]["value"];

export function parseReviewFit(value: string | null | undefined): ReviewFit | null {
  return REVIEW_FIT_OPTIONS.some((option) => option.value === value) ? value as ReviewFit : null;
}

export function parseReviewSort(value: string | null | undefined): ReviewSort {
  return REVIEW_SORT_OPTIONS.some((option) => option.value === value) ? value as ReviewSort : "newest";
}

export function reviewFitLabel(value: string | null | undefined): string | null {
  return REVIEW_FIT_OPTIONS.find((option) => option.value === value)?.label ?? null;
}

export function reviewPercentage(count: number, total: number): number {
  return total > 0 ? Math.round((Math.max(0, count) / total) * 100) : 0;
}
