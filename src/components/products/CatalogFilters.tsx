"use client";

export type CatalogCategoryOption = {
  name: string;
  slug: string;
  depth: number;
};

const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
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
  categories,
  showCategories,
  onChange,
  onClear,
}: {
  category: string;
  minPrice: string;
  maxPrice: string;
  size: string;
  categories: CatalogCategoryOption[];
  showCategories: boolean;
  onChange: (updates: Record<string, string>) => void;
  onClear: () => void;
}) {
  const hasFilters = Boolean((showCategories && category) || minPrice || maxPrice || size);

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

      <fieldset>
        <legend className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-gray-700">Size</legend>
        <div className="flex flex-wrap gap-2">
          {SIZES.map((value) => {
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
      </fieldset>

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
