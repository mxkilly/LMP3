"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, Star, ThumbsUp } from "lucide-react";
import {
  REVIEW_FIT_OPTIONS,
  REVIEW_SORT_OPTIONS,
  reviewFitLabel,
  reviewPercentage,
  type ReviewFit,
  type ReviewSort,
} from "@/lib/reviews";

type Review = {
  id: string;
  name: string;
  rating: number;
  title?: string | null;
  body: string;
  fit?: string | null;
  helpfulCount: number;
  isVerified: boolean;
  createdAt: string;
};

type ReviewSummary = {
  average: number;
  total: number;
  ratings: Record<string, number>;
  fits: Record<string, number>;
};

const EMPTY_SUMMARY: ReviewSummary = { average: 0, total: 0, ratings: {}, fits: {} };

function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <span className="inline-flex" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, index) => <Star key={index} size={size} className={index < Math.round(rating) ? "fill-brand-gold text-brand-gold" : "text-gray-300"} aria-hidden="true" />)}
    </span>
  );
}

export default function ProductReviews({ productId }: { productId: string }) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [summary, setSummary] = useState<ReviewSummary>(EMPTY_SUMMARY);
  const [filteredTotal, setFilteredTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [rating, setRating] = useState<number | null>(null);
  const [fit, setFit] = useState<ReviewFit | null>(null);
  const [sort, setSort] = useState<ReviewSort>("newest");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState({ name: "", title: "", rating: 5, fit: "" as ReviewFit | "", body: "" });
  const [submitting, setSubmitting] = useState(false);
  const [formMessage, setFormMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ productId, page: String(page), limit: "6", sort });
    if (rating) params.set("rating", String(rating));
    if (fit) params.set("fit", fit);
    setLoading(true);
    setLoadError("");
    fetch(`/api/reviews?${params}`, { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Unable to load reviews");
        return payload;
      })
      .then((payload) => {
        setReviews((current) => page === 1 ? payload.reviews ?? [] : [...current, ...(payload.reviews ?? [])]);
        setSummary(payload.summary ?? EMPTY_SUMMARY);
        setFilteredTotal(Number(payload.total) || 0);
        setPages(Number(payload.pages) || 1);
      })
      .catch((error) => {
        if (!(error instanceof DOMException && error.name === "AbortError")) setLoadError(error instanceof Error ? error.message : "Unable to load reviews");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [fit, page, productId, rating, sort]);

  function changeFilters(next: { rating?: number | null; fit?: ReviewFit | null; sort?: ReviewSort }) {
    if ("rating" in next) setRating(next.rating ?? null);
    if ("fit" in next) setFit(next.fit ?? null);
    if (next.sort) setSort(next.sort);
    setPage(1);
    setReviews([]);
  }

  async function submitReview(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setFormMessage(null);
    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, fit: form.fit || undefined, title: form.title || undefined, productId }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Unable to submit review");
      setForm({ name: "", title: "", rating: 5, fit: "", body: "" });
      setFormMessage({ ok: true, text: payload.message });
    } catch (error) {
      setFormMessage({ ok: false, text: error instanceof Error ? error.message : "Unable to submit review" });
    } finally {
      setSubmitting(false);
    }
  }

  async function markHelpful(reviewId: string) {
    try {
      const response = await fetch(`/api/reviews/${reviewId}/helpful`, { method: "POST" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Unable to record vote");
      setReviews((current) => current.map((review) => review.id === reviewId ? { ...review, helpfulCount: payload.helpfulCount } : review));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Unable to record vote");
    }
  }

  const fitTotal = Object.values(summary.fits).reduce((sum, count) => sum + count, 0);
  const dominantFit = REVIEW_FIT_OPTIONS
    .map((option) => ({ ...option, count: summary.fits[option.value] ?? 0 }))
    .sort((a, b) => b.count - a.count)[0];

  return (
    <section aria-labelledby="product-reviews-heading" className="space-y-7">
      <div className="grid gap-6 border border-gray-200 p-5 sm:grid-cols-[10rem_minmax(0,1fr)]">
        <div className="text-center sm:border-r sm:border-gray-200 sm:pr-5">
          <h2 id="product-reviews-heading" className="text-xs font-black uppercase tracking-[0.18em] text-gray-500">Customer reviews</h2>
          <p className="mt-2 text-4xl font-black tracking-tight">{summary.total ? summary.average.toFixed(1) : "—"}</p>
          <Stars rating={summary.average} size={17} />
          <p className="mt-1 text-xs text-gray-500">{summary.total} {summary.total === 1 ? "review" : "reviews"}</p>
        </div>
        <div className="space-y-2">
          {[5, 4, 3, 2, 1].map((value) => {
            const count = summary.ratings[String(value)] ?? 0;
            const selected = rating === value;
            return (
              <button key={value} type="button" onClick={() => changeFilters({ rating: selected ? null : value })} aria-pressed={selected} className="grid min-h-8 w-full grid-cols-[2.75rem_minmax(0,1fr)_2rem] items-center gap-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black">
                <span>{value} star</span><span className="h-1.5 overflow-hidden bg-gray-100"><span className="block h-full bg-brand-gold" style={{ width: `${reviewPercentage(count, summary.total)}%` }} /></span><span className="text-right text-gray-500">{count}</span>
              </button>
            );
          })}
          {fitTotal > 0 && dominantFit?.count > 0 && <p className="pt-2 text-xs text-gray-600"><strong>{reviewPercentage(dominantFit.count, fitTotal)}%</strong> of reviewers say this item is {dominantFit.label.toLowerCase()}.</p>}
        </div>
      </div>

      <div className="flex flex-wrap gap-3 border-b border-gray-200 pb-4">
        <label className="min-w-36 flex-1"><span className="sr-only">Filter reviews by fit</span><select value={fit ?? ""} onChange={(event) => changeFilters({ fit: event.target.value as ReviewFit || null })} className="input-field min-h-11 w-full text-sm"><option value="">All fits</option>{REVIEW_FIT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
        <label className="min-w-40 flex-1"><span className="sr-only">Sort reviews</span><select value={sort} onChange={(event) => changeFilters({ sort: event.target.value as ReviewSort })} className="input-field min-h-11 w-full text-sm">{REVIEW_SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
        {(rating || fit) && <button type="button" onClick={() => changeFilters({ rating: null, fit: null })} className="min-h-11 px-3 text-xs font-bold underline underline-offset-4">Clear filters</button>}
      </div>

      {loadError && <p role="alert" className="border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">{loadError}</p>}
      {!loading && reviews.length === 0 && !loadError && (
        <div className="border border-dashed border-gray-300 px-5 py-10 text-center"><Star className="mx-auto text-gray-200" size={32} aria-hidden="true" /><p className="mt-3 font-bold">{summary.total ? "No reviews match these filters" : "No reviews yet"}</p><p className="mt-1 text-xs text-gray-500">{summary.total ? "Try another rating or fit selection." : "Be the first to share how this style worked for you."}</p></div>
      )}
      <div className="space-y-4">
        {reviews.map((review) => (
          <article key={review.id} className="border-b border-gray-200 pb-5">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><Stars rating={review.rating} />{review.title && <h3 className="mt-1 font-bold text-gray-900">{review.title}</h3>}</div><time dateTime={review.createdAt} className="text-[11px] text-gray-400">{new Date(review.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}</time></div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs"><span className="font-semibold">{review.name}</span>{review.isVerified && <span className="inline-flex items-center gap-1 text-green-700"><BadgeCheck size={13} aria-hidden="true" /> Verified purchase</span>}{review.fit && <span className="bg-gray-100 px-2 py-1 text-gray-600">Fit: {reviewFitLabel(review.fit)}</span>}</div>
            <p className="mt-3 text-sm leading-relaxed text-gray-600">{review.body}</p>
            <button type="button" onClick={() => markHelpful(review.id)} className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-brand-black"><ThumbsUp size={14} aria-hidden="true" /> Helpful ({review.helpfulCount})</button>
          </article>
        ))}
      </div>
      {page < pages && <button type="button" disabled={loading} onClick={() => setPage((current) => current + 1)} className="btn-outline min-h-11 w-full text-xs disabled:opacity-50">{loading ? "Loading…" : `Load more reviews (${Math.max(0, filteredTotal - reviews.length)} remaining)`}</button>}

      <form onSubmit={submitReview} className="space-y-4 border border-gray-200 bg-gray-50 p-5">
        <div><h3 className="font-black uppercase tracking-tight">Write a review</h3><p className="mt-1 text-xs text-gray-500">Reviews are moderated before they appear.</p></div>
        <fieldset><legend className="mb-2 text-xs font-semibold">Your rating</legend><div className="flex gap-1">{[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" onClick={() => setForm((current) => ({ ...current, rating: value }))} aria-label={`Rate ${value} star${value === 1 ? "" : "s"}`} aria-pressed={form.rating === value} className="flex h-11 w-11 items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black"><Star size={21} className={value <= form.rating ? "fill-brand-gold text-brand-gold" : "text-gray-300"} aria-hidden="true" /></button>)}</div></fieldset>
        <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold">Your name<input required minLength={2} maxLength={60} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} className="input-field mt-1 w-full bg-white text-sm" /></label><label className="text-xs font-semibold">Fit (optional)<select value={form.fit} onChange={(event) => setForm((current) => ({ ...current, fit: event.target.value as ReviewFit | "" }))} className="input-field mt-1 w-full bg-white text-sm"><option value="">Not sure</option>{REVIEW_FIT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label></div>
        <label className="block text-xs font-semibold">Review title (optional)<input maxLength={120} value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} className="input-field mt-1 w-full bg-white text-sm" placeholder="Sum up your experience" /></label>
        <label className="block text-xs font-semibold">Your review<textarea required minLength={10} maxLength={1200} rows={4} value={form.body} onChange={(event) => setForm((current) => ({ ...current, body: event.target.value }))} className="input-field mt-1 w-full resize-y bg-white text-sm" placeholder="Tell others about quality, fit, and styling." /></label>
        {formMessage && <p role={formMessage.ok ? "status" : "alert"} className={`text-xs font-semibold ${formMessage.ok ? "text-green-700" : "text-red-700"}`}>{formMessage.text}</p>}
        <button type="submit" disabled={submitting} className="btn-primary min-h-11 text-xs disabled:opacity-50">{submitting ? "Submitting…" : "Submit review"}</button>
      </form>
    </section>
  );
}
