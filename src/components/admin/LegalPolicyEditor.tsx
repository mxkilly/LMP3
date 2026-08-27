"use client";

import { ExternalLink, Save } from "lucide-react";

export interface AdminLegalPolicy {
  id: "terms" | "delivery" | "refundCancellation" | "privacy";
  title: string;
  canonicalPath: string;
  content: string;
  updatedAt: string | null;
  usingDefault: boolean;
}

function updatedLabel(value: string | null): string {
  if (!value) return "Ready-to-publish default is active";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Saved"
    : `Saved ${date.toLocaleString("en-GH", { dateStyle: "medium", timeStyle: "short" })}`;
}

export default function LegalPolicyEditor({
  policy,
  saving,
  error,
  onChange,
  onSave,
}: {
  policy: AdminLegalPolicy;
  saving: boolean;
  error: string;
  onChange: (content: string) => void;
  onSave: () => void;
}) {
  const helpId = `legal-${policy.id}-help`;
  const errorId = `legal-${policy.id}-error`;
  return (
    <section className="border border-gray-200 bg-white p-4 sm:p-6" aria-labelledby={`legal-${policy.id}-heading`}>
      <div className="flex flex-col gap-3 border-b border-gray-200 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 id={`legal-${policy.id}-heading`} className="text-lg font-black text-brand-black">{policy.title}</h2>
            {policy.usingDefault && <span className="border border-brand-gold/40 bg-brand-gold/10 px-2 py-1 text-[10px] font-black uppercase tracking-wider text-amber-900">Default active</span>}
          </div>
          <p className="mt-1 text-xs text-gray-500">{updatedLabel(policy.updatedAt)}</p>
        </div>
        <a href={policy.canonicalPath} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 self-start text-xs font-bold text-brand-black underline decoration-gray-300 underline-offset-4 hover:decoration-brand-gold">
          View public page <ExternalLink size={14} aria-hidden="true" />
        </a>
      </div>

      <label htmlFor={`legal-${policy.id}-content`} className="mt-5 block text-xs font-black uppercase tracking-wider text-gray-700">Policy content</label>
      <p id={helpId} className="mt-1 text-xs leading-5 text-gray-500">
        Limited Markdown only: use <code className="bg-gray-100 px-1">##</code> for section headings, <code className="bg-gray-100 px-1">###</code> for subheadings, <code className="bg-gray-100 px-1">-</code> for lists and <code className="bg-gray-100 px-1">**bold**</code> for emphasis. Raw HTML is rejected.
      </p>
      <textarea
        id={`legal-${policy.id}-content`}
        name="content"
        value={policy.content}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby={`${helpId}${error ? ` ${errorId}` : ""}`}
        aria-invalid={Boolean(error) || undefined}
        className={`mt-3 min-h-[32rem] w-full resize-y border bg-white p-4 font-mono text-sm leading-6 outline-none transition-colors focus:ring-2 focus:ring-brand-black ${error ? "border-red-500" : "border-gray-300"}`}
        maxLength={50_000}
        spellCheck
      />
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          {error && <p id={errorId} role="alert" className="text-xs font-semibold text-red-700">{error}</p>}
          <p className="text-xs text-gray-400">{policy.content.length.toLocaleString("en")} / 50,000 characters</p>
        </div>
        <button type="button" onClick={onSave} disabled={saving} className="btn-primary inline-flex min-h-11 items-center gap-2 px-5 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60">
          <Save size={15} aria-hidden="true" /> {saving ? "Saving…" : `Save ${policy.title}`}
        </button>
      </div>
    </section>
  );
}
