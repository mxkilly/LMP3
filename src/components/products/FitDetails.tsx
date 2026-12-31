"use client";

import { useState } from "react";
import { Ruler } from "lucide-react";
import { REVIEW_FIT_OPTIONS } from "@/lib/reviews";
import { availableSizeMeasurements } from "@/lib/sizeFinder";
import type { Product } from "@/types";

const fields = [
  ["chestCm", "Chest"], ["bustCm", "Bust"], ["underbustCm", "Underbust"],
  ["waistCm", "Waist"], ["hipsCm", "Hips"], ["garmentLengthCm", "Length"], ["inseamCm", "Inseam"],
] as const;

export default function FitDetails({ product, sizes, selected, whatsapp, onReviews }: {
  product: Product; sizes: string[]; selected: string; whatsapp: string; onReviews: () => void;
}) {
  const [inches, setInches] = useState(false);
  const rows = availableSizeMeasurements(product.sizeMeasurements ?? [], sizes);
  const columns = fields.filter(([key]) => rows.some(row => Number(row[key]) > 0));
  const votes = REVIEW_FIT_OPTIONS.map(option => ({
    ...option, count: product.reviews?.filter(review => review.fit === option.value).length ?? 0,
  }));
  const total = votes.reduce((sum, vote) => sum + vote.count, 0);
  return (
    <div className="mt-3 border-y border-gray-200">
      <details className="group text-xs">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold marker:content-none">
          <Ruler size={17} aria-hidden="true" /> {columns.length ? "Compare garment measurements" : "How to check the fit"}
          <span className="ml-auto text-lg group-open:rotate-45" aria-hidden="true">+</span>
        </summary>
        <div className="space-y-3 pb-4 leading-5 text-gray-700">
          <p>Lay a similar garment flat. Double the width at the chest, waist or hips to compare circumferences. Measure length from top to hem.</p>
          {columns.length > 0 ? <>
            <div className="flex flex-wrap items-center justify-between">
              <strong>Garment sizes ({inches ? "in" : "cm"})</strong>
              <button type="button" className="min-h-11 font-bold underline" onClick={() => setInches(!inches)}>Use {inches ? "centimetres" : "inches"}</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right tabular-nums">
                <caption className="sr-only">Measurements for {product.name} in {inches ? "inches" : "centimetres"}</caption>
                <thead><tr><th className="text-left">Size</th>{columns.map(([key, label]) => <th key={key} className="p-2">{label}</th>)}</tr></thead>
                <tbody>{rows.map(row => (
                  <tr key={row.sizeLabel} className={row.sizeLabel.toLowerCase() === selected.toLowerCase() ? "bg-black text-white" : "border-t"}>
                    <th scope="row" className="p-2 text-left">{row.sizeLabel}</th>
                    {columns.map(([key]) => <td key={key} className="p-2">{row[key] ? Number((Number(row[key]) / (inches ? 2.54 : 1)).toFixed(1)) : "—"}</td>)}
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </> : <p>Exact measurements for this item aren’t listed yet. The size guide is a general reference.</p>}
          <a className="inline-flex min-h-11 items-center font-bold underline underline-offset-4" href={whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Could you confirm the garment measurements for ${product.name}${selected ? ` in size ${selected}` : ""}?`)}` : "/contact"}>Ask about {selected ? `size ${selected}` : "measurements"}</a>
        </div>
      </details>
      {total > 0 && <button type="button" onClick={onReviews} className="block w-full border-t py-3 text-left text-xs">
        <span className="font-semibold underline underline-offset-4">Fit feedback ({total})</span>
        <span className="mt-3 grid grid-cols-3 gap-2">
          {votes.map(({ value, label, count }) => <span key={value}>
            <span className="mb-2 block h-1 bg-gray-200"><span className="block h-full bg-brand-pink" style={{ width: `${100 * count / total}%` }} /></span>
            {label} · {count}
          </span>)}
        </span>
      </button>}
    </div>
  );
}
