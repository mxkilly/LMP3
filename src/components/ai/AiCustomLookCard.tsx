"use client";

import { Scissors, Sparkles } from "lucide-react";
import { useId } from "react";
import type { AiCustomLookResult } from "@/lib/ai/types";

function Detail({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div className="min-w-0">
      <dt className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-neutral-500">{label}</dt>
      <dd className="mt-0.5 break-words text-xs leading-5 text-neutral-800">{value}</dd>
    </div>
  );
}

function Suggestions({ label, values }: { label: string; values: string[] }) {
  if (!values.length) return null;
  return (
    <div>
      <h5 className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-neutral-500">{label}</h5>
      <ul className="mt-1 flex flex-wrap gap-1.5" role="list">
        {values.map((value, index) => (
          <li key={`${value}-${index}`} className="max-w-full break-words rounded-full border border-black/10 bg-white px-2.5 py-1 text-[11px] leading-4 text-neutral-700">{value}</li>
        ))}
      </ul>
    </div>
  );
}

export default function AiCustomLookCard({
  customLook,
  onPrompt,
  interactionReady = true,
}: {
  customLook: AiCustomLookResult;
  onPrompt: (message: string) => void;
  interactionReady?: boolean;
}) {
  const headingId = useId();

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-brand-pink/25 bg-[#fffafc]" aria-labelledby={headingId}>
      <header className="border-b border-brand-pink/15 bg-white px-4 py-3">
        <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-pink">
          <Scissors size={13} aria-hidden="true" /> Custom style idea · Not a LAMPSI product
        </p>
        <h3 id={headingId} className="mt-1 text-base font-extrabold text-neutral-950">Custom Look / Sewing Brief</h3>
        <p className="mt-1 text-[11px] leading-4 text-neutral-600">Creative concepts for a tailor or seamstress. Exact measurements must be taken from you, not inferred from an image.</p>
      </header>

      <div className="space-y-3 p-3">
        {customLook.ideas.map((idea, index) => (
          <article key={`${idea.title}-${index}`} className="min-w-0 rounded-xl border border-black/10 bg-white p-3" aria-labelledby={`${headingId}-idea-${index}`}>
            <div className="flex min-w-0 items-start gap-2">
              <Sparkles size={15} className="mt-0.5 shrink-0 text-brand-gold" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-neutral-500">Idea {index + 1} · {idea.occasion}</p>
                <h4 id={`${headingId}-idea-${index}`} className="break-words text-sm font-extrabold leading-5 text-neutral-950">{idea.title}</h4>
              </div>
            </div>

            <dl className="mt-3 grid min-w-0 grid-cols-1 gap-3 border-t border-black/5 pt-3 sm:grid-cols-2">
              <Detail label="Silhouette" value={idea.silhouette} />
              <Detail label="Neckline" value={idea.neckline} />
              <Detail label="Sleeves" value={idea.sleeveStyle} />
              <Detail label="Length" value={idea.garmentLength} />
              <Detail label="General fit" value={idea.generalFit} />
              <Detail label="Fabric suitability" value={idea.fabricSuitability} />
              <Detail label="Lining" value={idea.liningRecommendation} />
              <Detail label="Coverage" value={idea.modestyConsiderations} />
            </dl>

            <div className="mt-3 space-y-2.5 border-t border-black/5 pt-3">
              <Suggestions label="Colour combinations" values={idea.colourCombinations} />
              <Suggestions label="Detail ideas" values={idea.detailIdeas} />
              <Suggestions label="Generic shoes" values={idea.shoeSuggestions} />
              <Suggestions label="Generic bags" values={idea.bagSuggestions} />
              <Suggestions label="Generic accessories" values={idea.accessorySuggestions} />
            </div>

            <div className="mt-3 rounded-lg bg-neutral-950 px-3 py-2.5 text-white">
              <p className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-brand-gold">Tailor / seamstress brief</p>
              <p className="mt-1 break-words text-xs leading-5 text-white/80">{idea.tailorBrief}</p>
            </div>
          </article>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2 border-t border-brand-pink/15 bg-white p-3 sm:grid-cols-2">
        <button type="button" disabled={!interactionReady} onClick={() => onPrompt("Give me another CUSTOM STYLE IDEA with a different silhouette. Keep it separate from LAMPSI products.")} className="min-h-11 rounded-lg border border-black/15 px-3 text-[10px] font-bold uppercase tracking-[0.1em] text-neutral-800 hover:border-brand-pink hover:text-brand-pink disabled:cursor-not-allowed disabled:opacity-45">Try another design</button>
        <button type="button" disabled={!interactionReady} onClick={() => onPrompt("Adapt the latest CUSTOM STYLE IDEA for more coverage and modesty without inferring anything about me.")} className="min-h-11 rounded-lg border border-black/15 px-3 text-[10px] font-bold uppercase tracking-[0.1em] text-neutral-800 hover:border-brand-pink hover:text-brand-pink disabled:cursor-not-allowed disabled:opacity-45">Make it more modest</button>
        <button type="button" disabled={!interactionReady} onClick={() => onPrompt("Make the latest CUSTOM STYLE IDEA more formal while keeping the same occasion and stated preferences.")} className="min-h-11 rounded-lg border border-black/15 px-3 text-[10px] font-bold uppercase tracking-[0.1em] text-neutral-800 hover:border-brand-pink hover:text-brand-pink disabled:cursor-not-allowed disabled:opacity-45">Make it more formal</button>
        <button type="button" disabled={!interactionReady} onClick={() => onPrompt("Change the colour palette for the latest CUSTOM STYLE IDEA. Ask which colour only if needed.")} className="min-h-11 rounded-lg border border-black/15 px-3 text-[10px] font-bold uppercase tracking-[0.1em] text-neutral-800 hover:border-brand-pink hover:text-brand-pink disabled:cursor-not-allowed disabled:opacity-45">Change colour</button>
        <button type="button" disabled={!interactionReady} onClick={() => onPrompt("Use the live LAMPSI catalogue to find real in-stock shoes, bags, or accessories for the latest CUSTOM STYLE IDEA. Present them separately as LAMPSI PRODUCTS.")} className="min-h-11 rounded-lg bg-neutral-950 px-3 text-[10px] font-bold uppercase tracking-[0.1em] text-white hover:bg-brand-pink disabled:cursor-not-allowed disabled:opacity-45 sm:col-span-2">Find matching LAMPSI accessories</button>
      </div>
    </section>
  );
}
