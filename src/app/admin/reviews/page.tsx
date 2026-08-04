"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AdminNav from "@/components/admin/AdminNav";
import { Star, Check, Trash2, X, Plus } from "lucide-react";
import { Skeleton } from "@/components/ui/Skeleton";

interface Review {
  id: string;
  name: string;
  rating: number;
  title: string | null;
  body: string;
  isApproved: boolean;
  createdAt: string;
  product: { id: string; name: string; slug: string };
}

interface ProductOption { id: string; name: string; }

export default function AdminReviewsPage() {
  const router = useRouter();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"pending" | "approved" | "all">("pending");
  const [acting, setActing] = useState<string | null>(null);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [reviewForm, setReviewForm] = useState({ productId: "", name: "", title: "", body: "", rating: 5 });

  useEffect(() => {
    fetch("/api/admin/products?all=true", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Unable to load products")))
      .then((data) => setProducts((data.products ?? []).map((product: ProductOption) => ({ id: product.id, name: product.name }))))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filter === "pending")  params.set("approved", "false");
    if (filter === "approved") params.set("approved", "true");
    fetch(`/api/admin/reviews?${params}`)
      .then((r) => {
        if (r.status === 401) { router.push("/admin/login"); return null; }
        return r.json();
      })
      .then((data) => { if (data) setReviews(data.reviews || []); })
      .finally(() => setLoading(false));
  }, [filter, router]);

  async function approve(id: string) {
    setActing(id);
    await fetch("/api/admin/reviews", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isApproved: true }),
    });
    setReviews((prev) => prev.map((r) => r.id === id ? { ...r, isApproved: true } : r));
    if (filter === "pending") setReviews((prev) => prev.filter((r) => r.id !== id));
    setActing(null);
  }

  async function reject(id: string) {
    setActing(id);
    await fetch("/api/admin/reviews", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isApproved: false }),
    });
    setReviews((prev) => prev.map((r) => r.id === id ? { ...r, isApproved: false } : r));
    if (filter === "approved") setReviews((prev) => prev.filter((r) => r.id !== id));
    setActing(null);
  }

  async function remove(id: string) {
    if (!confirm("Delete this review permanently?")) return;
    setActing(id);
    await fetch("/api/admin/reviews", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setReviews((prev) => prev.filter((r) => r.id !== id));
    setActing(null);
  }

  async function createReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creating) return;
    setCreating(true);
    setCreateError("");
    try {
      const response = await fetch("/api/admin/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reviewForm),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to create review.");
      setFilter("approved");
      setReviews((current) => [data.review, ...current]);
      setReviewForm({ productId: "", name: "", title: "", body: "", rating: 5 });
      setShowCreate(false);
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : "Unable to create review.");
    } finally {
      setCreating(false);
    }
  }

  const pending  = reviews.filter((r) => !r.isApproved).length;
  const approved = reviews.filter((r) => r.isApproved).length;

  return (
    <div className="flex min-h-screen">
      <AdminNav />
      <main className="flex-1 p-8 overflow-auto">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
          <div>
            <h1 className="text-2xl font-black">Reviews</h1>
            <p className="text-sm text-gray-500 mt-0.5">
              {pending} pending · {approved} approved
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setShowCreate((value) => !value)} className="btn-primary px-3 py-1.5 text-xs">
              <Plus size={14} /> Add review
            </button>
            {(["pending", "approved", "all"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider border transition-colors ${
                  filter === f
                    ? "border-brand-black bg-brand-black text-white"
                    : "border-gray-300 text-gray-600 hover:border-gray-500"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {showCreate && (
          <form onSubmit={createReview} className="mb-6 grid gap-4 border border-gray-200 bg-white p-5 lg:grid-cols-2">
            <div className="space-y-4">
              <label htmlFor="review-product" className="block text-xs font-bold uppercase tracking-wider">Product<select id="review-product" required value={reviewForm.productId} onChange={(event) => setReviewForm((value) => ({ ...value, productId: event.target.value }))} className="input-field mt-1"><option value="">Select a product</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label>
              <label htmlFor="review-author" className="block text-xs font-bold uppercase tracking-wider">Reviewer name<input id="review-author" required value={reviewForm.name} onChange={(event) => setReviewForm((value) => ({ ...value, name: event.target.value }))} className="input-field mt-1" /></label>
              <label htmlFor="review-title" className="block text-xs font-bold uppercase tracking-wider">Review title<input id="review-title" value={reviewForm.title} onChange={(event) => setReviewForm((value) => ({ ...value, title: event.target.value }))} className="input-field mt-1" /></label>
            </div>
            <div className="space-y-4">
              <fieldset><legend className="text-xs font-bold uppercase tracking-wider">Rating</legend><div className="mt-2 flex gap-1">{[1, 2, 3, 4, 5].map((rating) => <button key={rating} type="button" onClick={() => setReviewForm((value) => ({ ...value, rating }))} aria-label={`${rating} stars`}><Star size={22} className={rating <= reviewForm.rating ? "fill-brand-gold text-brand-gold" : "text-gray-300"} /></button>)}</div></fieldset>
              <label htmlFor="review-body" className="block text-xs font-bold uppercase tracking-wider">Review<textarea id="review-body" required minLength={10} maxLength={1000} rows={5} value={reviewForm.body} onChange={(event) => setReviewForm((value) => ({ ...value, body: event.target.value }))} className="input-field mt-1 resize-none" /></label>
              {createError && <p role="alert" className="text-sm text-red-600">{createError}</p>}
              <button type="submit" disabled={creating} className="btn-primary w-full">{creating ? "Publishing…" : "Publish review"}</button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <Star size={40} className="mx-auto mb-3 opacity-20" />
            <p>No {filter === "all" ? "" : filter} reviews</p>
          </div>
        ) : (
          <div className="space-y-3">
            {reviews.map((r) => (
              <div
                key={r.id}
                className={`border p-4 ${r.isApproved ? "border-green-200 bg-green-50/40" : "border-yellow-200 bg-yellow-50/40"}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <div className="flex">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            size={12}
                            className={i < r.rating ? "text-brand-gold fill-brand-gold" : "text-gray-300"}
                          />
                        ))}
                      </div>
                      <span className="text-sm font-semibold">{r.name}</span>
                      <span className="text-xs text-gray-400">
                        on <a href={`/product/${r.product.slug}`} target="_blank" rel="noopener noreferrer" className="underline hover:text-brand-black">{r.product.name}</a>
                      </span>
                      <span className="text-xs text-gray-400">
                        {new Date(r.createdAt).toLocaleDateString("en-GH")}
                      </span>
                      {r.isApproved ? (
                        <span className="text-xs font-bold text-green-700 bg-green-100 px-1.5 py-0.5 rounded-full">Approved</span>
                      ) : (
                        <span className="text-xs font-bold text-yellow-700 bg-yellow-100 px-1.5 py-0.5 rounded-full">Pending</span>
                      )}
                    </div>
                    {r.title && (
                      <p className="text-sm font-semibold text-gray-800 mb-0.5">{r.title}</p>
                    )}
                    <p className="text-sm text-gray-600 line-clamp-3">{r.body}</p>
                  </div>

                  <div className="flex items-center gap-1 flex-shrink-0">
                    {!r.isApproved && (
                      <button
                        onClick={() => approve(r.id)}
                        disabled={acting === r.id}
                        className="p-2 rounded text-green-600 hover:bg-green-100 transition-colors disabled:opacity-40"
                        title="Approve"
                      >
                        <Check size={18} />
                      </button>
                    )}
                    {r.isApproved && (
                      <button
                        onClick={() => reject(r.id)}
                        disabled={acting === r.id}
                        className="p-2 rounded text-yellow-600 hover:bg-yellow-100 transition-colors disabled:opacity-40"
                        title="Unpublish"
                      >
                        <X size={18} />
                      </button>
                    )}
                    <button
                      onClick={() => remove(r.id)}
                      disabled={acting === r.id}
                      className="p-2 rounded text-red-500 hover:bg-red-100 transition-colors disabled:opacity-40"
                      title="Delete"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
