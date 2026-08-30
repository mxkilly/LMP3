import Link from "next/link";
import { Bot, CheckCircle2, CircleUserRound, MessageSquareMore, PackageSearch, Scissors, Shirt, TriangleAlert, Wrench } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import type { AiAdminMessagePresentation } from "@/lib/ai/adminPresentation";
import { formatAiAdminDate } from "@/lib/ai/adminDisplay";

type TranscriptMessage = {
  id: string;
  role: string;
  kind: string;
  content: string;
  createdAt: Date | string;
  presentation?: AiAdminMessagePresentation | null;
};

function ProductSummary({ presentation }: { presentation: AiAdminMessagePresentation }) {
  if (!presentation.products.length) return null;
  return (
    <section className="mt-4 border-t border-pink-100 pt-4" aria-label="Products recommended in this response">
      <h3 className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-gray-500"><PackageSearch size={14} aria-hidden="true" /> Recommended products</h3>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {presentation.products.map((product) => (
          <li key={product.id} className="border border-gray-200 bg-white p-3">
            <Link href={`/admin/products/${product.id}/edit`} className="text-sm font-bold text-gray-800 hover:text-brand-pink">{product.name}</Link>
            <p className="mt-1 text-xs text-gray-500">{product.isRange ? `${formatPrice(product.minPrice)}–${formatPrice(product.maxPrice)}` : formatPrice(product.minPrice)}</p>
            {product.availableSizes.length || product.availableColors.length ? <p className="mt-1 text-[11px] leading-5 text-gray-400">{[product.availableSizes.length ? `Sizes: ${product.availableSizes.join(", ")}` : "", product.availableColors.length ? `Colours: ${product.availableColors.join(", ")}` : ""].filter(Boolean).join(" · ")}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function OutfitSummary({ outfit }: { outfit: NonNullable<AiAdminMessagePresentation["outfit"]> }) {
  const total = outfit.totalKind === "exact" && outfit.exactTotal != null ? outfit.exactTotal : outfit.startingTotal;
  return (
    <section className="mt-4 border border-gray-200 bg-white p-4" aria-label="Outfit built in this response">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h3 className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-gray-700"><Shirt size={14} className="text-brand-pink" aria-hidden="true" /> {outfit.title}</h3><p className="mt-1 text-xs capitalize text-gray-500">{outfit.occasion.replaceAll("_", " ")}</p></div>
        <p className="text-sm font-black">{outfit.totalKind === "starting" ? "From " : ""}{formatPrice(total)}</p>
      </div>
      <ul className="mt-3 divide-y divide-gray-100 border-t border-gray-100">
        {outfit.items.map((item) => (
          <li key={`${item.slot}-${item.product.id}`} className="flex items-center justify-between gap-3 py-2 text-xs">
            <span className="min-w-0"><span className="mr-2 font-bold capitalize text-gray-500">{item.slot.replaceAll("_", " ")}</span><Link href={`/admin/products/${item.product.id}/edit`} className="font-semibold text-gray-800 hover:text-brand-pink">{item.product.name}</Link></span>
            <span className="shrink-0 font-semibold">{item.priceKind === "starting" ? "From " : ""}{formatPrice(item.unitPrice)}</span>
          </li>
        ))}
      </ul>
      {outfit.requiresSelection ? <p className="mt-2 text-[11px] font-semibold text-amber-700">A customer selection was still required for an exact total.</p> : null}
    </section>
  );
}

function ToolSummary({ tools }: { tools: AiAdminMessagePresentation["tools"] }) {
  if (!tools.length) return null;
  return (
    <section className="mt-4 border-t border-gray-200 pt-3" aria-label="Assistant tools used">
      <h3 className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-gray-500"><Wrench size={13} aria-hidden="true" /> Tool actions</h3>
      <ul className="mt-2 flex flex-wrap gap-2">
        {tools.map((tool) => (
          <li key={tool.label} className={`inline-flex items-center gap-1.5 border px-2 py-1 text-[11px] font-semibold ${tool.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
            {tool.ok ? <CheckCircle2 size={12} aria-hidden="true" /> : <TriangleAlert size={12} aria-hidden="true" />}
            {tool.label} · {tool.ok ? "completed" : "not completed"}
          </li>
        ))}
      </ul>
    </section>
  );
}

function CustomLookSummary({ customLook }: { customLook: NonNullable<AiAdminMessagePresentation["customLook"]> }) {
  return (
    <section className="mt-4 border border-pink-200 bg-white p-4" aria-label="Custom sewing ideas in this response">
      <h3 className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-brand-pink"><Scissors size={14} aria-hidden="true" /> Custom style idea · Not a LAMPSI product</h3>
      <ul className="mt-3 space-y-3">
        {customLook.ideas.map((idea, index) => (
          <li key={`${idea.title}-${index}`} className="border-l-2 border-pink-200 pl-3">
            <p className="text-sm font-bold text-gray-900">{idea.title}</p>
            <p className="mt-1 text-xs text-gray-500">{idea.occasion} · {idea.silhouette} · {idea.garmentLength}</p>
            <p className="mt-1 text-xs leading-5 text-gray-700"><span className="font-semibold">Tailor brief:</span> {idea.tailorBrief}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function MessagePresentation({ presentation }: { presentation: AiAdminMessagePresentation }) {
  return <><ProductSummary presentation={presentation} />{presentation.customLook ? <CustomLookSummary customLook={presentation.customLook} /> : null}{presentation.outfit ? <OutfitSummary outfit={presentation.outfit} /> : null}<ToolSummary tools={presentation.tools} /></>;
}

export default function AiTranscript({ messages }: { messages: TranscriptMessage[] }) {
  return (
    <ol className="space-y-3" aria-label="Conversation transcript">
      {messages.map((message) => {
        const isAssistant = message.role === "ASSISTANT";
        const isEvent = message.role === "EVENT" || message.kind === "EVENT";
        const Icon = isEvent ? MessageSquareMore : isAssistant ? Bot : CircleUserRound;
        const label = isEvent ? "System event" : isAssistant ? "AI Assistant" : "Customer";
        return (
          <li key={message.id} className={`border p-4 ${isEvent ? "border-gray-200 bg-gray-50" : isAssistant ? "border-pink-100 bg-pink-50/50" : "border-gray-200 bg-white"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-gray-700">
                <Icon size={15} className={isAssistant ? "text-brand-pink" : "text-gray-500"} aria-hidden="true" />
                {label}
              </span>
              <time dateTime={new Date(message.createdAt).toISOString()} className="text-xs text-gray-400">
                {formatAiAdminDate(message.createdAt)}
              </time>
            </div>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-gray-800">{message.content}</p>
            {message.presentation ? <MessagePresentation presentation={message.presentation} /> : null}
          </li>
        );
      })}
    </ol>
  );
}
