"use client";

import { useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, Ruler, X } from "lucide-react";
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
type SizeFinderStep = "intro" | "measure";

export default function SizeFinder({
  open,
  onOpenChange,
  productId,
  productName,
  categoryPath,
  measurements,
  availableSizes,
  onViewSizeGuide,
  onSelectSize,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId: string;
  productName: string;
  categoryPath: string[];
  measurements: ProductSizeMeasurementInput[];
  availableSizes: string[];
  onViewSizeGuide: () => void;
  onSelectSize: (size: string) => void;
}) {
  const [step, setStep] = useState<SizeFinderStep>("intro");
  const [body, setBody] = useState<Partial<Record<SizeBodyField, string>>>({});
  const [fitPreference, setFitPreference] = useState<FitPreference>("regular");
  const [usualSize, setUsualSize] = useState("");
  const [result, setResult] = useState<SizeFinderResult | null>(null);
  const supported = genericSizeFinderSupported(categoryPath, productName);
  const eligibleMeasurements = useMemo(
    () => availableSizeMeasurements(measurements, availableSizes),
    [availableSizes, measurements],
  );
  const relevantFields = useMemo(
    () => FIELD_ORDER.filter((field) => eligibleMeasurements.some((row) => typeof row[field] === "number" && row[field]! > 0)),
    [eligibleMeasurements],
  );

  function resetFlow() {
    setStep("intro");
    setBody({});
    setFitPreference("regular");
    setUsualSize("");
    setResult(null);
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) resetFlow();
    onOpenChange(nextOpen);
  }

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
    handleOpenChange(false);
    onViewSizeGuide();
  }

  const insufficient = !supported || relevantFields.length === 0;

  function closeFinder() {
    handleOpenChange(false);
  }

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="size-finder-overlay fixed inset-0 z-[300] bg-black/60" />
        <Dialog.Content className="size-finder-content fixed inset-x-0 bottom-0 z-[301] max-h-[92dvh] overflow-y-auto rounded-t-2xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl focus:outline-none sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[min(38rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:p-7">
          <div className="pr-12">
            <Dialog.Title className="flex items-center gap-2 text-xl font-black uppercase tracking-tight"><Ruler size={20} aria-hidden="true" /> Find Your Size</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm leading-relaxed text-gray-500">A garment-measurement match for {productName}. Your entries are used for this calculation only and are not saved.</Dialog.Description>
          </div>
          <Dialog.Close className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full text-gray-600 hover:bg-gray-100" aria-label="Close size finder"><X size={20} aria-hidden="true" /></Dialog.Close>

          {step === "intro" ? (
            <div className="size-finder-step mt-6" key="intro">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-brand-pink">How it works</p>
              <ol className="mt-3 grid gap-2.5 sm:grid-cols-3">
                <li className="rounded-lg border border-gray-200 bg-gray-50 p-4"><span className="text-xs font-black text-gray-400">01</span><p className="mt-2 text-sm font-semibold leading-snug">We use garment measurements supplied for this item.</p></li>
                <li className="rounded-lg border border-gray-200 bg-gray-50 p-4"><span className="text-xs font-black text-gray-400">02</span><p className="mt-2 text-sm font-semibold leading-snug">You enter only the body measurements this item supports.</p></li>
                <li className="rounded-lg border border-gray-200 bg-gray-50 p-4"><span className="text-xs font-black text-gray-400">03</span><p className="mt-2 text-sm font-semibold leading-snug">We compare them without guessing or saving your entries.</p></li>
              </ol>
              <div className="mt-5 rounded-lg border border-brand-gold/30 bg-brand-gold/5 px-4 py-3 text-sm text-gray-700">
                {insufficient ? "We’ll check this item’s measurement availability before asking for any details." : `${relevantFields.length} supported measurement ${relevantFields.length === 1 ? "field is" : "fields are"} available for this item.`}
              </div>
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                <button type="button" onClick={() => setStep("measure")} className="btn-primary min-h-12">Get Started</button>
                <button type="button" onClick={showSizeGuide} className="btn-outline min-h-12">View Size Guide</button>
              </div>
            </div>
          ) : insufficient ? (
            <div className="size-finder-step mt-6" key="unavailable">
              <button type="button" onClick={() => setStep("intro")} className="mb-4 inline-flex min-h-11 items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-600 hover:text-brand-black"><ArrowLeft size={16} aria-hidden="true" /> How it works</button>
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-5">
                <p className="font-bold text-gray-900">Personalized fit is not available for this item yet.</p>
                <p className="mt-2 text-sm leading-relaxed text-gray-600">There are not enough garment measurements to calculate a safe match. Use the LAMPSI size guide and the product&apos;s listed sizes—we won&apos;t guess.</p>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  <button type="button" onClick={showSizeGuide} className="btn-primary min-h-11">View Size Guide</button>
                  <button type="button" onClick={closeFinder} className="btn-outline min-h-11">Use Listed Sizes</button>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={calculate} className="size-finder-step mt-6 space-y-5" key="measure">
              <button type="button" onClick={() => setStep("intro")} className="inline-flex min-h-11 items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-600 hover:text-brand-black"><ArrowLeft size={16} aria-hidden="true" /> How it works</button>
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

              {result?.bestMatch && availableSizes.some(size => size.toLowerCase() === result.bestMatch?.toLowerCase()) && (
                <button type="button" className="btn-primary min-h-12 w-full" onClick={() => {
                  const size = availableSizes.find(value => value.toLowerCase() === result.bestMatch?.toLowerCase());
                  if (size) { onSelectSize(size); closeFinder(); }
                }}>Select size {result.bestMatch}</button>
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
