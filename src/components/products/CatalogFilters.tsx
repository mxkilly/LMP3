"use client";

import { COLOUR_SWATCHES, EDIT_TITLES, type StyleFacets } from "@/lib/styleEdits";
export type CatalogCategoryOption = {
  name: string;
  slug: string;
  depth: number;
};

const SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "2XL", "3XL", "4XL"];
const PRICE_RANGES = [
  { label: "Under GH₵50", min: "0", max: "50" },
  { label: "GH₵50 – 100", min: "50", max: "100" },
  { label: "GH₵100 – 200", min: "100", max: "200" },
  { label: "GH₵200 – 400", min: "200", max: "400" },
  { label: "Over GH₵400", min: "400", max: "999999" },
];

export default function CatalogFilters({
  category,
  minPrice,
  maxPrice,
  size,
  color, occasion, inStock, facets, hasFilters,
  categories,
  showCategories,
  onChange,
  onClear,
}: {
  category: string;
  minPrice: string;
  maxPrice: string;
  size: string;
  color: string;
  occasion: string;
  inStock: boolean;
  facets: StyleFacets;
  hasFilters: boolean;
  categories: CatalogCategoryOption[];
  showCategories: boolean;
  onChange: (updates: Record<string, string>) => void;
  onClear: () => void;
}) {
  const sizes = [...SIZES.filter(value => facets.sizes.includes(value)), ...facets.sizes.filter(value => !SIZES.includes(value))];

  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-black uppercase tracking-[0.12em]">Filter</h2>
        {hasFilters && (
          <button type="button" onClick={onClear} className="min-h-10 text-xs font-bold text-brand-red underline decoration-brand-red/40 underline-offset-4 hover:decoration-brand-red">
            Clear all
          </button>
        )}
      </div>

      <label className="flex min-h-11 cursor-pointer items-center gap-3 border-y border-gray-200 text-sm font-semibold">
        <input type="checkbox" className="h-4 w-4 accent-brand-black" checked={inStock} onChange={() => onChange({ inStock: inStock ? "" : "true" })} />
        In stock only
      </label>
      {facets.occasions.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-gray-700">Occasion</legend>
          {facets.occasions.map(({ label }) => (
            <label key={label} className="flex min-h-10 cursor-pointer items-center gap-3 text-sm">
              <input type="checkbox" checked={occasion === label} onChange={() => onChange({ occasion: occasion === label ? "" : label })} className="h-4 w-4 accent-brand-black" />
              {EDIT_TITLES[label]}
            </label>
          ))}
        </fieldset>
      )}
      {facets.colors.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-gray-700">Colour</legend>
          <p className="mb-2 text-xs leading-5 text-gray-600">Includes photo colours when no shade is listed. Check options on the item.</p>
          <div className="grid grid-cols-2 gap-x-1">
            {facets.colors.map(value => (
              <button key={value} type="button" aria-pressed={color === value} onClick={() => onChange({ color: value === color ? "" : value })}
                className={`flex min-h-11 items-center gap-2 break-words px-1 text-left text-xs font-medium hover:bg-gray-50 aria-pressed:bg-gray-100 aria-pressed:font-bold ${value.length > 8 ? "col-span-2" : ""}`}>
                <span className="h-5 w-5 shrink-0 rounded-full border border-black/15" style={{ background: COLOUR_SWATCHES[value] || "#eee" }} />
                {value}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {sizes.length > 0 && <fieldset>
        <legend className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-gray-700">Size</legend>
        <div className="flex flex-wrap gap-2">
          {sizes.map((value) => {
            const selected = size === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => onChange({ size: selected ? "" : value })}
                aria-pressed={selected}
                className={`min-h-10 min-w-10 border px-2.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black focus-visible:ring-offset-2 ${selected ? "border-brand-black bg-brand-black text-white" : "border-gray-300 text-gray-700 hover:border-brand-black"}`}
              >
                {value}
              </button>
            );
          })}
        </div>
      </fieldset>}

      <fieldset>
        <legend className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-gray-700">Price</legend>
        <div className="space-y-1">
          {PRICE_RANGES.map((range) => {
            const selected = minPrice === range.min && maxPrice === range.max;
            return (
              <button
                key={range.label}
                type="button"
                onClick={() => onChange({ minPrice: selected ? "" : range.min, maxPrice: selected ? "" : range.max })}
                aria-pressed={selected}
                className={`block min-h-10 w-full px-2 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black ${selected ? "bg-brand-black font-semibold text-white" : "text-gray-600 hover:bg-gray-50 hover:text-brand-black"}`}
              >
                {range.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      {showCategories && categories.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-gray-700">Category</legend>
          <div className="max-h-72 space-y-0.5 overflow-y-auto pr-1">
            {categories.map((option) => {
              const selected = category === option.slug;
              return (
                <button
                  key={option.slug}
                  type="button"
                  onClick={() => onChange({ category: selected ? "" : option.slug })}
                  aria-pressed={selected}
                  className={`block min-h-10 w-full px-2 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black ${selected ? "bg-gray-100 font-bold text-brand-black" : "text-gray-600 hover:text-brand-black"}`}
                  style={{ paddingLeft: `${0.5 + option.depth * 0.75}rem` }}
                >
                  {option.name}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
    </div>
  );
}
