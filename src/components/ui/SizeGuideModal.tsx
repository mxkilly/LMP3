"use client";

import { X } from "lucide-react";

interface SizeGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const WOMEN_SIZES = [
  { size: "XS", bust: "80-83", waist: "62-65", hips: "88-91" },
  { size: "S",  bust: "84-87", waist: "66-69", hips: "92-95" },
  { size: "M",  bust: "88-93", waist: "70-75", hips: "96-101" },
  { size: "L",  bust: "94-99", waist: "76-81", hips: "102-107" },
  { size: "XL", bust: "100-107", waist: "82-89", hips: "108-115" },
  { size: "2XL", bust: "108-117", waist: "90-99", hips: "116-125" },
  { size: "3XL", bust: "118-128", waist: "100-110", hips: "126-136" },
];

const TIPS = [
  "Measure your bust at the fullest point, keeping the tape level.",
  "Measure your waist at the narrowest point.",
  "Measure your hips at the fullest point, about 20cm below your waist.",
  "If you are between sizes, size up for a more comfortable fit.",
];

export default function SizeGuideModal({ open, onClose }: SizeGuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Size guide"
    >
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative bg-white w-full sm:max-w-lg sm:rounded-sm max-h-[90vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 sticky top-0 bg-white z-10">
          <h2 className="font-black text-lg">Size Guide</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-brand-black transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <div className="px-5 py-5">
          <p className="text-xs text-gray-500 mb-4">
            All measurements are in <strong>centimetres (cm)</strong>.
          </p>

          {/* Table */}
          <div className="overflow-x-auto -mx-5">
            <table className="w-full text-sm min-w-[360px]">
              <thead className="bg-brand-black text-white text-[10px] uppercase tracking-widest">
                <tr>
                  <th className="text-left px-5 py-2.5">Size</th>
                  <th className="text-left px-3 py-2.5">Bust (cm)</th>
                  <th className="text-left px-3 py-2.5">Waist (cm)</th>
                  <th className="text-left px-3 py-2.5">Hips (cm)</th>
                </tr>
              </thead>
              <tbody>
                {WOMEN_SIZES.map((row, i) => (
                  <tr
                    key={row.size}
                    className={`border-t border-gray-100 ${i % 2 === 0 ? "bg-white" : "bg-gray-50"}`}
                  >
                    <td className="px-5 py-2.5 font-bold">{row.size}</td>
                    <td className="px-3 py-2.5 text-gray-600">{row.bust}</td>
                    <td className="px-3 py-2.5 text-gray-600">{row.waist}</td>
                    <td className="px-3 py-2.5 text-gray-600">{row.hips}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Tips */}
          <div className="mt-5 bg-brand-gold/10 border border-brand-gold/30 p-4">
            <p className="text-xs font-bold text-brand-gold-dark uppercase tracking-widest mb-2">
              How to measure
            </p>
            <ul className="space-y-1.5">
              {TIPS.map((tip, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-gray-600">
                  <span className="text-brand-gold font-bold flex-shrink-0">{i + 1}.</span>
                  {tip}
                </li>
              ))}
            </ul>
          </div>

          <p className="text-[10px] text-gray-400 mt-4 text-center">
            Sizes may vary slightly by style. When in doubt, we recommend sizing up.
          </p>
        </div>
      </div>
    </div>
  );
}
