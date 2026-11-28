"use client";

import { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Ruler, X } from "lucide-react";
import {
  availableSizeMeasurements,
  genericSizeFinderSupported,
  recommendProductSize,
  type FitPreference,
  type ProductSizeMeasurementInput,
  type SizeBodyField,
  type SizeFinderResult,
} from "@/lib/sizeFinder";
import { recordProductInteraction } from "@/lib/productDiscovery.client";

const FIELD_LABELS: Record<SizeBodyField, string> = {
  chestCm: "Chest",
  bustCm: "Bust",
  waistCm: "Waist",
  hipsCm: "Hips",
};
const FIELD_ORDER = Object.keys(FIELD_LABELS) as SizeBodyField[];

export default function SizeFinder({
  open,
  onOpenChange,
  productId,
  productName,
  categoryPath,
  measurements,
  availableSizes,
  onViewSizeGuide,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId: string;
  productName: string;
  categoryPath: string[];
  measurements: ProductSizeMeasurementInput[];
  availableSizes: string[];
  onViewSizeGuide: () => void;
}) {
  const [body, setBody] = useState<Partial<Record<SizeBodyField, string>>>({});
  const [fitPreference, setFitPreference] = useState<FitPreference>("regular");
  const [usualSize, setUsualSize] = useState("");
  const [result, setResult] = useState<SizeFinderResult | null>(null);
  const supported = genericSizeFinderSupported(categoryPath);
  const eligibleMeasurements = useMemo(
    () => availableSizeMeasurements(measurements, availableSizes),
    [availableSizes, measurements],
  );
  const relevantFields = useMemo(
    () => FIELD_ORDER.filter((field) => eligibleMeasurements.some((row) => typeof row[field] === "number" && row[field]! > 0)),
    [eligibleMeasurements],
  );

  useEffect(() => {
    if (open) setResult(null);
  }, [open]);

  function calculate(event: React.FormEvent) {
    event.preventDefault();
    recordProductInteraction(productId, "SIZE_FINDER");
    const parsedBody = Object.fromEntries(
      relevantFields.flatMap((field) => {
        const value = Number(body[field]);
        return Number.isFinite(value) && value > 0 ? [[field, value]] : [];
      }),
    );
    setResult(recommendProductSize({ measurements, availableSizes, body: parsedBody, fitPreference, usualSize }));
  }

  function showSizeGuide() {
    onOpenChange(false);
    onViewSizeGuide();
  }

  const insufficient = !supported || relevantFields.length === 0;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="store-dialog-overlay fixed inset-0 z-[300] bg-black/60" />
        <Dialog.Content className="store-dialog-content fixed inset-x-0 bottom-0 z-[301] max-h-[92dvh] overflow-y-auto rounded-t-2xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl focus:outline-none sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[min(38rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:p-7">
          <div className="pr-12">
            <Dialog.Title className="flex items-center gap-2 text-xl font-black uppercase tracking-tight"><Ruler size={20} aria-hidden="true" /> Find Your Size</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm leading-relaxed text-gray-500">A garment-measurement match for {productName}. Your entries are used for this calculation only and are not saved.</Dialog.Description>
          </div>
          <Dialog.Close className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full text-gray-600 hover:bg-gray-100" aria-label="Close size finder"><X size={20} aria-hidden="true" /></Dialog.Close>

          {insufficient ? (
            <div className="mt-6 rounded-lg border border-gray-200 bg-gray-50 p-5">
              <p className="font-bold text-gray-900">We don&apos;t have enough garment measurements to calculate a personalized size yet.</p>
              <p className="mt-2 text-sm text-gray-600">Use the LAMPSI size guide and the product&apos;s listed options. We won&apos;t guess.</p>
              <button type="button" onClick={showSizeGuide} className="btn-primary mt-5 min-h-11 w-full">View Size Guide</button>
            </div>
          ) : (
            <form onSubmit={calculate} className="mt-6 space-y-5">
              <fieldset>
                <legend className="text-xs font-bold uppercase tracking-widest text-gray-600">Your body measurements (cm)</legend>
                <p className="mt-1 text-xs text-gray-500">Measure around the body with the tape level. Enter at least one available field.</p>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {relevantFields.map((field) => (
                    <label key={field} className="text-xs font-semibold text-gray-700">{FIELD_LABELS[field]}
                      <input type="number" min="20" max="300" step="0.5" inputMode="decimal" value={body[field] ?? ""} onChange={(event) => { setBody((current) => ({ ...current, [field]: event.target.value })); setResult(null); }} className="input-field mt-1 w-full" placeholder="cm" />
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend className="text-xs font-bold uppercase tracking-widest text-gray-600">Preferred fit</legend>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {(["fitted", "regular", "relaxed"] as FitPreference[]).map((preference) => (
                    <button key={preference} type="button" onClick={() => { setFitPreference(preference); setResult(null); }} aria-pressed={fitPreference === preference} className="min-h-11 rounded-full border border-gray-300 px-2 text-xs font-bold capitalize aria-pressed:border-brand-black aria-pressed:bg-brand-black aria-pressed:text-white">{preference}</button>
                  ))}
                </div>
              </fieldset>

              {availableSizes.length > 0 && (
                <label className="block text-xs font-semibold text-gray-700">Usual size <span className="font-normal text-gray-400">(optional, tie-break only)</span>
                  <select value={usualSize} onChange={(event) => { setUsualSize(event.target.value); setResult(null); }} className="input-field mt-1 w-full"><option value="">Not sure</option>{availableSizes.map((size) => <option key={size} value={size}>{size}</option>)}</select>
                </label>
              )}

              {result && (
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-4" role="status" aria-live="polite">
                  {result.status === "recommended" ? <><p className="text-xs font-bold uppercase tracking-widest text-gray-500">Best match</p><p className="mt-1 text-3xl font-black text-brand-black">{result.bestMatch}</p><p className="mt-2 text-sm text-gray-600">Based on {result.comparedFields} comparable garment measurement{result.comparedFields === 1 ? "" : "s"}; confidence is {result.confidence}.</p>{result.relaxedAlternative && <p className="mt-2 text-sm font-semibold">Choose {result.relaxedAlternative} for more room.</p>}</> : <><p className="font-bold text-gray-900">We couldn&apos;t calculate a safe match from these measurements.</p><p className="mt-1 text-sm text-gray-600">We won&apos;t guess. Check the size guide or adjust your entries.</p></>}
                </div>
              )}

              <div className="grid gap-2 sm:grid-cols-2">
                <button type="submit" className="btn-primary min-h-12">Find My Size</button>
                <button type="button" onClick={showSizeGuide} className="btn-outline min-h-12">View Size Guide</button>
              </div>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
