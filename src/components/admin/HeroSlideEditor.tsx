"use client";

import { FormEvent, useState } from "react";
import { Eye, EyeOff, Plus, Save, Trash2 } from "lucide-react";
import HeroImageSourceField from "@/components/admin/HeroImageSourceField";
import { useAdminNotifications } from "@/components/admin/AdminNotifications";

export interface HeroBannerRecord {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  link: string | null;
  ctaText: string;
  secondaryLink: string | null;
  secondaryCtaText: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface HeroBannerDraft {
  title: string;
  subtitle: string;
  imageUrl: string;
  link: string;
  ctaText: string;
  secondaryLink: string;
  secondaryCtaText: string;
  sortOrder: string;
}

const EMPTY_DRAFT: HeroBannerDraft = {
  title: "",
  subtitle: "",
  imageUrl: "",
  link: "/shop",
  ctaText: "Shop Now",
  secondaryLink: "",
  secondaryCtaText: "",
  sortOrder: "0",
};

function initialDraft(slide?: HeroBannerRecord): HeroBannerDraft {
  if (!slide) return EMPTY_DRAFT;
  return {
    title: slide.title,
    subtitle: slide.subtitle || "",
    imageUrl: slide.imageUrl,
    link: slide.link || "",
    ctaText: slide.ctaText,
    secondaryLink: slide.secondaryLink || "",
    secondaryCtaText: slide.secondaryCtaText || "",
    sortOrder: String(slide.sortOrder),
  };
}

interface HeroSlideEditorProps {
  slide?: HeroBannerRecord;
  onSave: (draft: HeroBannerDraft) => Promise<void>;
  onToggle?: () => Promise<void>;
  onDelete?: () => Promise<void>;
}

export default function HeroSlideEditor({ slide, onSave, onToggle, onDelete }: HeroSlideEditorProps) {
  const notifications = useAdminNotifications();
  const [draft, setDraft] = useState<HeroBannerDraft>(() => initialDraft(slide));
  const [saving, setSaving] = useState(false);
  const [action, setAction] = useState<"toggle" | "delete" | null>(null);
  const [imageUploading, setImageUploading] = useState(false);
  const [error, setError] = useState("");
  const mode = slide ? "edit" : "create";
  const fieldId = slide ? `hero-${slide.id}` : "hero-new";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || imageUploading) return;
    if (!draft.imageUrl.trim()) {
      const message = "Upload an image or enter an image URL before saving this slide.";
      setError(message);
      notifications.error(message);
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave(draft);
      notifications.success(slide ? "Hero slide saved successfully." : "Hero slide added successfully.");
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Unable to save the Hero slide.";
      setError(message);
      notifications.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function runAction(kind: "toggle" | "delete", callback?: () => Promise<void>) {
    if (!callback || saving || imageUploading || action) return;
    setAction(kind);
    setError("");
    try {
      await callback();
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : `Unable to ${kind} this Hero slide.`;
      setError(message);
      notifications.error(message);
    } finally {
      setAction(null);
    }
  }

  return (
    <form className="space-y-4 border border-gray-200 bg-white p-4 sm:p-5" onSubmit={submit}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold">{slide ? slide.title : "Add a Hero slide"}</h3>
          <p className="mt-1 text-xs text-gray-500">
            {slide ? `Order ${slide.sortOrder} · ${slide.isActive ? "Live" : "Hidden"}` : "Upload an image or keep using a public image URL."}
          </p>
        </div>
        {slide && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={saving || imageUploading || action !== null}
              onClick={() => void runAction("toggle", onToggle)}
              className="inline-flex min-h-10 items-center gap-1.5 px-3 text-xs font-bold text-gray-600 hover:bg-gray-100 disabled:opacity-50"
              aria-label={slide.isActive ? `Hide ${slide.title}` : `Show ${slide.title}`}
            >
              {slide.isActive ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
              {slide.isActive ? "Hide" : "Show"}
            </button>
            <button
              type="button"
              disabled={saving || imageUploading || action !== null}
              onClick={() => void runAction("delete", onDelete)}
              className="inline-flex min-h-10 items-center gap-1.5 px-3 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
              aria-label={`Delete ${slide.title}`}
            >
              <Trash2 size={15} aria-hidden="true" /> Delete
            </button>
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
        <label htmlFor={`${fieldId}-title`} className="text-xs font-bold uppercase tracking-wider">
          Headline
          <input
            id={`${fieldId}-title`}
            required
            minLength={2}
            maxLength={120}
            value={draft.title}
            onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
            className="input-field mt-1"
            placeholder="New season dropping now"
          />
        </label>
        <label htmlFor={`${fieldId}-order`} className="text-xs font-bold uppercase tracking-wider">
          Sort order
          <input
            id={`${fieldId}-order`}
            required
            type="number"
            min="0"
            max="999"
            value={draft.sortOrder}
            onChange={(event) => setDraft((current) => ({ ...current, sortOrder: event.target.value }))}
            className="input-field mt-1"
          />
        </label>
      </div>

      <HeroImageSourceField
        fieldId={fieldId}
        savedImageUrl={slide?.imageUrl || ""}
        value={draft.imageUrl}
        disabled={saving || action !== null}
        onChange={(imageUrl) => setDraft((current) => ({ ...current, imageUrl }))}
        onUploadStateChange={setImageUploading}
      />

      <label htmlFor={`${fieldId}-subtitle`} className="block text-xs font-bold uppercase tracking-wider">
        Supporting text
        <input
          id={`${fieldId}-subtitle`}
          maxLength={240}
          value={draft.subtitle}
          onChange={(event) => setDraft((current) => ({ ...current, subtitle: event.target.value }))}
          className="input-field mt-1"
        />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label htmlFor={`${fieldId}-cta`} className="text-xs font-bold uppercase tracking-wider">
          Button label
          <input
            id={`${fieldId}-cta`}
            required
            maxLength={40}
            value={draft.ctaText}
            onChange={(event) => setDraft((current) => ({ ...current, ctaText: event.target.value }))}
            className="input-field mt-1"
          />
        </label>
        <label htmlFor={`${fieldId}-link`} className="text-xs font-bold uppercase tracking-wider">
          Button link
          <input
            id={`${fieldId}-link`}
            required
            maxLength={2_048}
            value={draft.link}
            onChange={(event) => setDraft((current) => ({ ...current, link: event.target.value }))}
            className="input-field mt-1"
            placeholder="/shop"
          />
        </label>
      </div>

      {error && <p role="alert" className="border border-red-100 bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}

      <button type="submit" className="btn-primary w-full" disabled={saving || imageUploading || action !== null}>
        {saving ? "Saving…" : mode === "create" ? <><Plus size={15} aria-hidden="true" /> Add Hero slide</> : <><Save size={15} aria-hidden="true" /> Save slide</>}
      </button>
    </form>
  );
}
