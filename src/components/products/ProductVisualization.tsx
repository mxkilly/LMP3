"use client";

import { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import Image from "next/image";
import { Loader2, Sparkles, X } from "lucide-react";
import { visualizationPresentations, type ProductVisualizationPresentation } from "@/lib/productVisualization";

type VisualizationState = "IDLE" | "PENDING" | "READY" | "FAILED";

export default function ProductVisualization({
  enabled,
  productId,
  productName,
  sourceImageId,
  categoryPath,
  tags,
}: {
  enabled: boolean;
  productId: string;
  productName: string;
  sourceImageId?: string;
  categoryPath: string[];
  tags: string;
}) {
  const [open, setOpen] = useState(false);
  const [presentation, setPresentation] = useState<ProductVisualizationPresentation | null>(null);
  const [status, setStatus] = useState<VisualizationState>("IDLE");
  const [imageUrl, setImageUrl] = useState("");
  const [error, setError] = useState("");
  const choices = useMemo(() => visualizationPresentations(categoryPath, tags), [categoryPath, tags]);

  async function loadVisualization(choice: ProductVisualizationPresentation, polling = false) {
    if (!sourceImageId) return;
    if (!polling) {
      setPresentation(choice);
      setError("");
      setImageUrl("");
    }
    setStatus("PENDING");
    try {
      const response = await fetch(`/api/products/${encodeURIComponent(productId)}/visualizations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceImageId, presentation: choice }),
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => ({}));
        throw new Error(failure.error || "AI visualization could not be created.");
      }
      const payload = await response.json().catch(() => ({}));
      if (response.status === 202 || payload.status === "PENDING") {
        setStatus("PENDING");
        return;
      }
      if (!payload.imageUrl) throw new Error(payload.error || "AI visualization could not be created.");
      setImageUrl(payload.imageUrl);
      setStatus("READY");
    } catch (caught) {
      setStatus("FAILED");
      setError(caught instanceof Error ? caught.message : "AI visualization could not be created.");
    }
  }

  useEffect(() => {
    if (!open || status !== "PENDING" || !presentation) return;
    const timer = window.setTimeout(() => void loadVisualization(presentation, true), 3_000);
    return () => window.clearTimeout(timer);
  }, [open, presentation, status]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!enabled || !sourceImageId || choices.length === 0) return null;

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { setOpen(next); if (!next && status !== "READY") setStatus("IDLE"); }}>
      <Dialog.Trigger asChild>
        <button type="button" className="mb-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-brand-black px-4 text-xs font-bold transition-colors hover:bg-brand-black hover:text-white"><Sparkles size={15} aria-hidden="true" /> View on AI Model</button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="store-dialog-overlay fixed inset-0 z-[300] bg-black/60" />
        <Dialog.Content className="store-dialog-content fixed inset-x-0 bottom-0 z-[301] max-h-[94dvh] overflow-y-auto rounded-t-2xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl focus:outline-none sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[min(44rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:p-7">
          <Dialog.Title className="pr-12 text-xl font-black uppercase tracking-tight">View on AI Model</Dialog.Title>
          <Dialog.Description className="mt-1 pr-10 text-sm text-gray-500">Generate a supplementary merchandising view of {productName}. No customer photo is requested or used.</Dialog.Description>
          <Dialog.Close className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full text-gray-600 hover:bg-gray-100" aria-label="Close AI visualization"><X size={20} aria-hidden="true" /></Dialog.Close>

          <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">AI visualization — appearance and garment details may vary.</p>

          <div className="mt-5 grid grid-cols-2 gap-2">
            {choices.map((choice) => (
              <button key={choice} type="button" onClick={() => void loadVisualization(choice)} disabled={status === "PENDING"} aria-pressed={presentation === choice} className="min-h-12 rounded-full border border-gray-300 px-4 text-sm font-bold aria-pressed:border-brand-black aria-pressed:bg-brand-black aria-pressed:text-white disabled:cursor-wait disabled:opacity-60">{choice === "FEMALE" ? "On Female Model" : "On Male Model"}</button>
            ))}
          </div>

          <div className="mt-5 flex min-h-80 items-center justify-center overflow-hidden rounded-lg bg-neutral-100">
            {status === "READY" && imageUrl ? <Image src={imageUrl} alt={`Supplementary AI visualization of ${productName}`} width={1024} height={1536} unoptimized className="max-h-[60dvh] w-auto object-contain" /> : status === "PENDING" ? <div className="px-5 text-center"><Loader2 className="mx-auto animate-spin" size={28} aria-hidden="true" /><p className="mt-3 text-sm font-semibold">Creating the visualization…</p><p className="mt-1 text-xs text-gray-500">This may take up to about 90 seconds. Keep this dialog open.</p></div> : status === "FAILED" ? <div className="max-w-md px-5 text-center" role="alert"><p className="font-bold">Visualization unavailable</p><p className="mt-2 text-sm text-gray-600">{error} The original catalog photos are unchanged.</p>{presentation && <button type="button" onClick={() => void loadVisualization(presentation)} className="btn-outline mt-4 min-h-11">Try again</button>}</div> : <div className="px-5 text-center"><Sparkles className="mx-auto text-gray-400" size={30} aria-hidden="true" /><p className="mt-3 text-sm font-semibold">Choose a model presentation to begin.</p><p className="mt-1 text-xs text-gray-500">A cached result will be reused when available.</p></div>}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
