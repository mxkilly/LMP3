"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Loader2, Sparkles, Trash2 } from "lucide-react";

type StyleProfile = {
  usualClothingSize: string | null;
  shoeSize: string | null;
  preferredColors: string[];
  colorsToAvoid: string[];
  preferredStyles: string[];
  coveragePreferences: string[];
  budgetMinGhs: number | null;
  budgetMaxGhs: number | null;
  favoriteCategories: string[];
  updatedAt: string;
};

type FormState = {
  usualClothingSize: string;
  shoeSize: string;
  preferredColors: string;
  colorsToAvoid: string;
  preferredStyles: string;
  coveragePreferences: string[];
  budgetMinGhs: string;
  budgetMaxGhs: string;
  favoriteCategories: string;
};

const COVERAGE_OPTIONS = [
  { value: "modest", label: "Modest styling" },
  { value: "more_coverage", label: "More coverage" },
  { value: "sleeves", label: "Sleeves preferred" },
  { value: "floor_length", label: "Floor-length options" },
  { value: "avoid_sleeveless", label: "Avoid sleeveless styles" },
] as const;

const EMPTY_FORM: FormState = {
  usualClothingSize: "",
  shoeSize: "",
  preferredColors: "",
  colorsToAvoid: "",
  preferredStyles: "",
  coveragePreferences: [],
  budgetMinGhs: "",
  budgetMaxGhs: "",
  favoriteCategories: "",
};

function profileToForm(profile: StyleProfile | null): FormState {
  if (!profile) return { ...EMPTY_FORM, coveragePreferences: [] };
  return {
    usualClothingSize: profile.usualClothingSize ?? "",
    shoeSize: profile.shoeSize ?? "",
    preferredColors: profile.preferredColors.join(", "),
    colorsToAvoid: profile.colorsToAvoid.join(", "),
    preferredStyles: profile.preferredStyles.join(", "),
    coveragePreferences: [...profile.coveragePreferences],
    budgetMinGhs: profile.budgetMinGhs?.toString() ?? "",
    budgetMaxGhs: profile.budgetMaxGhs?.toString() ?? "",
    favoriteCategories: profile.favoriteCategories.join(", "),
  };
}

function list(value: string): string[] {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

function budget(value: string): number | null {
  return value.trim() ? Number(value) : null;
}

export default function StylePreferencesPage() {
  const router = useRouter();
  const clearButtonRef = useRef<HTMLButtonElement>(null);
  const [profile, setProfile] = useState<StyleProfile | null>(null);
  const [form, setForm] = useState<FormState>({ ...EMPTY_FORM, coveragePreferences: [] });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/account/style-preferences", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) {
          router.push("/auth/login");
          return null;
        }
        const payload = await response.json() as { profile?: StyleProfile | null; error?: string };
        if (!response.ok) throw new Error(payload.error || "Your style preferences could not be loaded.");
        return payload.profile ?? null;
      })
      .then((savedProfile) => {
        if (savedProfile === undefined) return;
        setProfile(savedProfile);
        setForm(profileToForm(savedProfile));
      })
      .catch((caught: unknown) => {
        if (caught instanceof Error && caught.name === "AbortError") return;
        setError(caught instanceof Error ? caught.message : "Your style preferences could not be loaded.");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [router]);

  function setField<Key extends keyof FormState>(key: Key, value: FormState[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
    setNotice("");
  }

  function toggleCoverage(value: string) {
    setField(
      "coveragePreferences",
      form.coveragePreferences.includes(value)
        ? form.coveragePreferences.filter((item) => item !== value)
        : [...form.coveragePreferences, value],
    );
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || clearing) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/account/style-preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          usualClothingSize: form.usualClothingSize.trim() || null,
          shoeSize: form.shoeSize.trim() || null,
          preferredColors: list(form.preferredColors),
          colorsToAvoid: list(form.colorsToAvoid),
          preferredStyles: list(form.preferredStyles),
          coveragePreferences: form.coveragePreferences,
          budgetMinGhs: budget(form.budgetMinGhs),
          budgetMaxGhs: budget(form.budgetMaxGhs),
          favoriteCategories: list(form.favoriteCategories),
        }),
      });
      const payload = await response.json() as { profile?: StyleProfile | null; error?: string };
      if (!response.ok) throw new Error(payload.error || "Your style preferences could not be saved.");
      const savedProfile = payload.profile ?? null;
      setProfile(savedProfile);
      setForm(profileToForm(savedProfile));
      setConfirmClear(false);
      setNotice(savedProfile ? "Your optional style preferences were saved." : "No style preferences are saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Your style preferences could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  function requestClear() {
    setConfirmClear(true);
    setError("");
    setNotice("");
    requestAnimationFrame(() => clearButtonRef.current?.focus());
  }

  async function clearProfile() {
    if (saving || clearing) return;
    setClearing(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/account/style-preferences", { method: "DELETE" });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error || "Your style preferences could not be cleared.");
      setProfile(null);
      setForm({ ...EMPTY_FORM, coveragePreferences: [] });
      setConfirmClear(false);
      setNotice("Your saved style profile was cleared.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Your style preferences could not be cleared.");
    } finally {
      setClearing(false);
    }
  }

  if (loading) {
    return (
      <div className="container-store max-w-2xl space-y-4 py-12" aria-busy="true">
        <div className="h-8 w-56 bg-gray-100 shimmer" />
        <div className="h-80 bg-gray-100 shimmer" />
      </div>
    );
  }

  return (
    <div className="container-store max-w-2xl py-8">
      <Link href="/account" className="mb-6 inline-flex min-h-11 items-center gap-1.5 text-sm text-gray-500 transition-colors hover:text-brand-black">
        <ArrowLeft size={15} aria-hidden="true" />
        Back to Account
      </Link>

      <header className="mb-6 flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-black text-white">
          <Sparkles size={19} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-black">Style Preferences</h1>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${profile ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"}`}>
              {profile ? "Saved profile" : "Not saved"}
            </span>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-gray-500">Optional choices that can make signed-in styling suggestions more relevant.</p>
        </div>
      </header>

      <section aria-labelledby="privacy-note-title" className="mb-6 border border-pink-200 bg-pink-50 p-4">
        <h2 id="privacy-note-title" className="text-sm font-bold text-neutral-900">You control what is remembered</h2>
        <p className="mt-1 text-xs leading-relaxed text-neutral-700">
          Nothing you mention in chat or show in an image is added here automatically. Preferences are saved only when you choose Save Preferences, and a request in one conversation can override them without changing this profile.
        </p>
      </section>

      <form onSubmit={save} className="space-y-7 border border-gray-200 p-5 sm:p-6">
        <fieldset>
          <legend className="text-sm font-bold uppercase tracking-widest">Sizes</legend>
          <p className="mt-1 text-xs text-gray-500">Use the sizing system you normally shop with. These are not body measurements.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="usual-clothing-size" className="mb-1 block text-xs font-semibold">Usual Clothing Size</label>
              <input id="usual-clothing-size" name="usualClothingSize" type="text" autoComplete="off" maxLength={20} value={form.usualClothingSize} onChange={(event) => setField("usualClothingSize", event.target.value)} className="input-field w-full" placeholder="For example, M or UK 12" />
            </div>
            <div>
              <label htmlFor="shoe-size" className="mb-1 block text-xs font-semibold">Shoe Size</label>
              <input id="shoe-size" name="shoeSize" type="text" autoComplete="off" maxLength={20} value={form.shoeSize} onChange={(event) => setField("shoeSize", event.target.value)} className="input-field w-full" placeholder="For example, EU 39" />
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-bold uppercase tracking-widest">Colour & Style</legend>
          <p id="comma-list-help" className="mt-1 text-xs text-gray-500">Separate up to 8 short choices with commas.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="preferred-colors" className="mb-1 block text-xs font-semibold">Preferred Colours</label>
              <input id="preferred-colors" name="preferredColors" type="text" autoComplete="off" maxLength={320} aria-describedby="comma-list-help" value={form.preferredColors} onChange={(event) => setField("preferredColors", event.target.value)} className="input-field w-full" placeholder="Black, cream, gold" />
            </div>
            <div>
              <label htmlFor="colors-to-avoid" className="mb-1 block text-xs font-semibold">Colours to Avoid</label>
              <input id="colors-to-avoid" name="colorsToAvoid" type="text" autoComplete="off" maxLength={320} aria-describedby="comma-list-help" value={form.colorsToAvoid} onChange={(event) => setField("colorsToAvoid", event.target.value)} className="input-field w-full" placeholder="Neon green, orange" />
            </div>
            <div>
              <label htmlFor="preferred-styles" className="mb-1 block text-xs font-semibold">Preferred Styles</label>
              <input id="preferred-styles" name="preferredStyles" type="text" autoComplete="off" maxLength={320} aria-describedby="comma-list-help" value={form.preferredStyles} onChange={(event) => setField("preferredStyles", event.target.value)} className="input-field w-full" placeholder="Minimal, tailored, A-line" />
            </div>
            <div>
              <label htmlFor="favorite-categories" className="mb-1 block text-xs font-semibold">Favourite Categories</label>
              <input id="favorite-categories" name="favoriteCategories" type="text" autoComplete="off" maxLength={320} aria-describedby="comma-list-help" value={form.favoriteCategories} onChange={(event) => setField("favoriteCategories", event.target.value)} className="input-field w-full" placeholder="Dresses, shoes, bags" />
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-bold uppercase tracking-widest">Coverage Preferences</legend>
          <p className="mt-1 text-xs text-gray-500">Choose styling details only; LAMPSI does not ask why you prefer them.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {COVERAGE_OPTIONS.map((option) => (
              <label key={option.value} className="flex min-h-11 cursor-pointer items-center gap-3 border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:border-brand-black">
                <input type="checkbox" name="coveragePreferences" value={option.value} checked={form.coveragePreferences.includes(option.value)} onChange={() => toggleCoverage(option.value)} className="h-4 w-4 accent-brand-black" />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-bold uppercase tracking-widest">Typical Budget</legend>
          <p className="mt-1 text-xs text-gray-500">Optional whole Ghana cedi range for recommendations.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="budget-min" className="mb-1 block text-xs font-semibold">Minimum (GHS)</label>
              <input id="budget-min" name="budgetMinGhs" type="number" inputMode="numeric" autoComplete="off" min={0} max={1_000_000} step={1} value={form.budgetMinGhs} onChange={(event) => setField("budgetMinGhs", event.target.value)} className="input-field w-full" placeholder="100" />
            </div>
            <div>
              <label htmlFor="budget-max" className="mb-1 block text-xs font-semibold">Maximum (GHS)</label>
              <input id="budget-max" name="budgetMaxGhs" type="number" inputMode="numeric" autoComplete="off" min={0} max={1_000_000} step={1} value={form.budgetMaxGhs} onChange={(event) => setField("budgetMaxGhs", event.target.value)} className="input-field w-full" placeholder="500" />
            </div>
          </div>
        </fieldset>

        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <p role="status" aria-live="polite" className="min-h-5 text-sm text-green-700">{notice}</p>

        <div className="flex flex-col gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <button type="submit" disabled={saving || clearing} className="btn-primary inline-flex min-h-11 items-center justify-center gap-2 px-6 disabled:opacity-60">
            {saving ? <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
            {saving ? "Saving…" : "Save Preferences"}
          </button>
          {profile && !confirmClear && (
            <button type="button" onClick={requestClear} disabled={saving || clearing} className="inline-flex min-h-11 items-center justify-center gap-2 px-3 text-sm font-semibold text-red-600 hover:text-red-700 disabled:opacity-50">
              <Trash2 size={15} aria-hidden="true" /> Clear Saved Profile
            </button>
          )}
        </div>
      </form>

      {profile && confirmClear && (
        <section aria-labelledby="clear-profile-title" className="mt-4 border border-red-200 bg-red-50 p-4">
          <h2 id="clear-profile-title" className="text-sm font-bold text-red-900">Clear all saved style preferences?</h2>
          <p className="mt-1 text-xs leading-relaxed text-red-800">This removes the optional profile from your account. Your orders, wishlist, and conversations are not changed.</p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button ref={clearButtonRef} type="button" onClick={() => void clearProfile()} disabled={clearing} className="inline-flex min-h-11 items-center justify-center gap-2 bg-red-700 px-5 text-sm font-bold text-white hover:bg-red-800 disabled:opacity-60">
              {clearing && <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
              {clearing ? "Clearing…" : "Yes, Clear Profile"}
            </button>
            <button type="button" onClick={() => setConfirmClear(false)} disabled={clearing} className="btn-outline min-h-11 px-5 text-sm disabled:opacity-60">Keep Preferences</button>
          </div>
        </section>
      )}

      {profile?.updatedAt && (
        <p className="mt-4 text-xs text-gray-400">
          Last updated {new Intl.DateTimeFormat("en-GH", { dateStyle: "medium", timeStyle: "short" }).format(new Date(profile.updatedAt))}
        </p>
      )}
    </div>
  );
}
