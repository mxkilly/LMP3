"use client";

import { Grid2X2, Grid3X3, StretchHorizontal } from "lucide-react";
import {
  CATALOG_DENSITY_OPTIONS,
  CATALOG_SHOW_OPTIONS,
  CATALOG_SORT_OPTIONS,
  type CatalogSort,
} from "@/lib/catalogControls";
import type { ProductGridDensity } from "@/lib/productGridLayout";

const DENSITY_ICONS = {
  larger: StretchHorizontal,
  standard: Grid2X2,
  dense: Grid3X3,
} satisfies Record<ProductGridDensity, typeof Grid2X2>;

export default function CatalogToolbar({
  total,
  page,
  show,
  sort,
  density,
  onChange,
}: {
  total: number;
  page: number;
  show: number;
  sort: CatalogSort;
  density: ProductGridDensity;
  onChange: (updates: Record<string, string>) => void;
}) {
  const first = total === 0 ? 0 : (page - 1) * show + 1;
  const last = Math.min(page * show, total);

  return (
    <div className="mb-5 flex flex-col gap-2 border-y border-gray-200 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs font-semibold text-gray-500" aria-live="polite">
        {total === 0 ? "No products" : `Showing ${first}–${last} of ${total}`}
      </p>

      <div className="flex flex-wrap items-end gap-2 sm:gap-3">
        <label className="min-w-32 flex-1 sm:min-w-[10rem] sm:flex-none">
          <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500">Sort</span>
          <select
            value={sort}
            onChange={(event) => onChange({ sort: event.target.value })}
            className="min-h-11 w-full border border-gray-300 bg-white px-3 text-sm focus:border-brand-black focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-black focus-visible:ring-offset-1"
          >
            {CATALOG_SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>

        <label className="hidden min-w-[6rem] sm:block">
          <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500">Show</span>
          <select
            value={show}
            onChange={(event) => onChange({ show: event.target.value })}
            className="min-h-11 w-full border border-gray-300 bg-white px-3 text-sm focus:border-brand-black focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-black focus-visible:ring-offset-1"
          >
            {CATALOG_SHOW_OPTIONS.map((count) => <option key={count} value={count}>{count}</option>)}
          </select>
        </label>

        <fieldset>
          <legend className="mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500">Grid</legend>
          <div className="flex border border-gray-300 bg-white">
            {CATALOG_DENSITY_OPTIONS.map((option) => {
              const Icon = DENSITY_ICONS[option.value];
              const selected = density === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onChange({ density: option.value })}
                  aria-label={option.label}
                  aria-pressed={selected}
                  title={option.label}
                  className={`flex h-11 w-11 items-center justify-center border-r border-gray-300 last:border-r-0 focus-visible:relative focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black ${selected ? "bg-brand-black text-white" : "text-gray-500 hover:bg-gray-50 hover:text-brand-black"}`}
                >
                  <Icon size={16} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>
    </div>
  );
}
