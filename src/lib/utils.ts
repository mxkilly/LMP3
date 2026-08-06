import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(amount: number | string | null | undefined): string {
  const numeric = Number(amount ?? 0);
  return `GH₵${(Number.isFinite(numeric) ? numeric : 0).toFixed(2)}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function generateOrderNumber(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  const random = Array.from(bytes, (value) => value.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  return `LMP-${timestamp}-${random}`;
}

export function truncate(text: string, length: number): string {
  if (text.length <= length) return text;
  return text.substring(0, length) + "…";
}

export function getDiscountPercent(price: number | string, comparePrice: number | string): number {
  const current = Number(price);
  const compare = Number(comparePrice);
  if (!Number.isFinite(current) || !Number.isFinite(compare) || compare <= 0 || current >= compare) return 0;
  return Math.round(((compare - current) / compare) * 100);
}

export function pluralize(count: number, word: string): string {
  return `${count} ${word}${count !== 1 ? "s" : ""}`;
}

// Ghana regions
export const GHANA_REGIONS = [
  "Greater Accra",
  "Ashanti",
  "Western",
  "Central",
  "Eastern",
  "Northern",
  "Upper East",
  "Upper West",
  "Volta",
  "Brong-Ahafo",
  "Savannah",
  "Bono East",
  "Ahafo",
  "North East",
  "Oti",
  "Western North",
];

export const DELIVERY_FEES: Record<string, number> = {
  "Greater Accra": 15,
  Ashanti: 25,
  Western: 30,
  Central: 25,
  Eastern: 25,
  Northern: 50,
  "Upper East": 60,
  "Upper West": 60,
  Volta: 35,
  "Brong-Ahafo": 40,
  Savannah: 55,
  "Bono East": 45,
  Ahafo: 45,
  "North East": 60,
  Oti: 40,
  "Western North": 45,
};

export const FREE_DELIVERY_THRESHOLD = 300;
