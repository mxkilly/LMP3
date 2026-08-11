"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ArrowLeft, Plus, Pencil, Trash2, ChevronRight, Home, ImageIcon, RefreshCw } from "lucide-react";
import MuiSkeleton from "@mui/material/Skeleton";
import AdminShell from "@/components/admin/AdminShell";
import CategoryCoverField from "@/components/admin/CategoryCoverField";
import StoreNavigationManager, { type StoreNavigationBootstrap } from "@/components/admin/StoreNavigationManager";
import { useAdminNotifications } from "@/components/admin/AdminNotifications";
import {
  buildCategoryMutation,
  collectUnavailableParentIds,
  createCategoryForm,
  createEmptyCategoryForm,
  flattenAdminCategoryTree,
  type AdminCategory,
  type CategoryFormState,
} from "@/lib/adminCategories";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

export default function AdminCategoriesPage() {
  const router = useRouter();
  const notifications = useAdminNotifications();
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminCategory | null>(null);
  const [form, setForm] = useState<CategoryFormState>(() => createEmptyCategoryForm());
  const [navigationData, setNavigationData] = useState<StoreNavigationBootstrap | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const repairInFlight = useRef(false);
  const [repairingNavigation, setRepairingNavigation] = useState(false);
  const [error, setError] = useState("");
  const [pageError, setPageError] = useState("");
  const loadSequence = useRef(0);

  const load = useCallback(async () => {
    const sequence = ++loadSequence.current;
    setPageError("");
    try {
      const res = await fetch("/api/admin/categories", { cache: "no-store", credentials: "same-origin" });
      if (res.status === 401) {
        router.replace("/admin/login");
        return;
      }
      const data = await res.json() as {
        categories?: AdminCategory[];
        navigation?: StoreNavigationBootstrap;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Unable to load categories.");
      if (sequence !== loadSequence.current) return;
      setCategories(data.categories ?? []);
      setNavigationData(data.navigation ?? null);
    } catch (caught) {
      if (sequence !== loadSequence.current) return;
      const message = caught instanceof Error ? caught.message : "Unable to load categories.";
      setPageError(message);
      notifications.error(message);
    } finally {
      if (sequence !== loadSequence.current) return;
      setLoading(false);
    }
  }, [notifications, router]);

  useEffect(() => {
    void load();
    return () => { loadSequence.current += 1; };
  }, [load]);

  function retryLoad() {
    setLoading(true);
    void load();
  }

  function openAdd() {
    setEditTarget(null);
    setForm(createEmptyCategoryForm());
    setError("");
    setShowForm(true);
  }

  function openEdit(cat: AdminCategory) {
    setEditTarget(cat);
    setForm(createCategoryForm(cat));
    setError("");
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    const body = buildCategoryMutation(form, editTarget?.id);

    try {
      const res = await fetch("/api/admin/categories", {
        method: editTarget ? "PATCH" : "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error?.formErrors?.[0] ?? data.error ?? "Unable to save category.");
      }
      setShowForm(false);
      notifications.success(editTarget ? "Category changes saved." : "Category created.");
      await load();
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Unable to save category.";
      setError(message);
      notifications.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(cat: AdminCategory) {
    try {
      const response = await fetch("/api/admin/categories", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: cat.id, isActive: !cat.isActive }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.error || "Unable to update category status.");
      }
      notifications.success(`${cat.name} is now ${cat.isActive ? "hidden" : "active"}.`);
      await load();
    } catch (caught) {
      notifications.error(caught instanceof Error ? caught.message : "Unable to update category status.");
    }
  }

  async function toggleHomepage(cat: AdminCategory) {
    try {
      const response = await fetch("/api/admin/categories", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: cat.id, showOnHomepage: !cat.showOnHomepage }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.error || "Unable to update homepage visibility.");
      }
      notifications.success(`${cat.name} ${cat.showOnHomepage ? "removed from" : "added to"} the homepage.`);
      await load();
    } catch (caught) {
      notifications.error(caught instanceof Error ? caught.message : "Unable to update homepage visibility.");
    }
  }

  async function handleDelete(cat: AdminCategory) {
    const label = cat._count.products > 0
      ? `This category has ${cat._count.products} product(s). It will be deactivated instead of deleted. Continue?`
      : `Delete category "${cat.name}"? This cannot be undone.`;
    if (!window.confirm(label)) return;

    try {
      const res = await fetch(`/api/admin/categories?id=${cat.id}`, { method: "DELETE", credentials: "same-origin" });
      if (!res.ok) {
        const errorPayload = await res.json().catch(() => ({}));
        throw new Error(errorPayload.error || "Unable to delete category.");
      }
      const data = await res.json();
      notifications.success(data.deactivated ? `"${cat.name}" was deactivated because it has products.` : `"${cat.name}" was deleted.`);
      await load();
    } catch (caught) {
      notifications.error(caught instanceof Error ? caught.message : "Unable to delete category.");
    }
  }

  async function repairStorefrontNavigation() {
    if (repairInFlight.current) return;
    repairInFlight.current = true;
    setRepairingNavigation(true);
    try {
      const response = await fetch("/api/admin/categories/storefront-navigation", { method: "POST", credentials: "same-origin" });
      if (!response.ok) {
        const errorPayload = await response.json().catch(() => ({}));
        throw new Error(errorPayload.error || "Unable to repair storefront navigation categories.");
      }
      const data = await response.json();
      notifications.success(
        data.created.length > 0
          ? `Created ${data.created.length} missing navigation categor${data.created.length === 1 ? "y" : "ies"}. Existing categories and products were preserved.`
          : "Store navigation categories are already complete. No changes were needed.",
      );
      await load();
    } catch (caught) {
      notifications.error(caught instanceof Error ? caught.message : "Unable to repair storefront navigation categories.");
    } finally {
      repairInFlight.current = false;
      setRepairingNavigation(false);
    }
  }

  const categoryRows = useMemo(() => flattenAdminCategoryTree(categories), [categories]);
  const unavailableParentIds = useMemo(() => collectUnavailableParentIds(editTarget), [editTarget]);
  const availableParentRows = useMemo(() => categoryRows.filter(
    ({ category }) => !unavailableParentIds.has(category.id),
  ), [categoryRows, unavailableParentIds]);

  return (
    <AdminShell>
        <div className="mb-6 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h1 className="text-2xl font-black">Categories</h1>
            <div className="grid w-full gap-2 sm:flex sm:w-auto">
              <button
                type="button"
                onClick={repairStorefrontNavigation}
                disabled={repairingNavigation}
                className="inline-flex min-h-11 items-center justify-center gap-2 border border-brand-black px-3 py-2 text-center text-xs font-bold leading-tight text-brand-black transition-colors hover:bg-gray-100 disabled:cursor-wait disabled:opacity-60 sm:max-w-64"
              >
                <RefreshCw size={15} className={repairingNavigation ? "animate-spin" : ""} />
                {repairingNavigation ? "Repairing navigation…" : "Create/Repair Store Navigation Categories"}
              </button>
              <button
                type="button"
                onClick={openAdd}
                className="inline-flex min-h-11 items-center justify-center gap-2 bg-brand-black px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-gray-800"
              >
                <Plus size={15} />
                Add Category
              </button>
            </div>
          </div>
        </div>

        <Dialog
          open={showForm}
          onOpenChange={(open) => {
            setShowForm(open);
            if (!open) setError("");
          }}
        >
          <DialogContent className="left-0 top-0 flex h-dvh max-h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col overflow-hidden sm:left-1/2 sm:top-1/2 sm:h-auto sm:max-h-[min(90dvh,48rem)] sm:max-w-xl sm:-translate-x-1/2 sm:-translate-y-1/2">
            <DialogHeader className="flex-shrink-0 pr-14">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="mb-2 inline-flex min-h-11 items-center gap-2 self-start text-sm font-bold text-gray-600 sm:hidden"
              >
                <ArrowLeft size={17} aria-hidden="true" /> Categories
              </button>
              <DialogTitle>
                {editTarget ? "Edit Category" : "New Category"}
              </DialogTitle>
              {editTarget && <p className="break-words text-xs text-gray-500">Editing {editTarget.name} · ID preserved</p>}
            </DialogHeader>

            <form id="category-editor-form" onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
              <div>
                <label
                  className="block text-xs font-bold uppercase tracking-widest text-gray-500 mb-1"
                  htmlFor="cat-name"
                >
                  Name *
                </label>
                <input
                  id="cat-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="min-h-11 w-full min-w-0 border border-gray-200 px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                  placeholder="e.g. Women's Dresses"
                />
              </div>

              <div>
                <label
                  className="block text-xs font-bold uppercase tracking-widest text-gray-500 mb-1"
                  htmlFor="cat-desc"
                >
                  Description
                </label>
                <textarea
                  id="cat-desc"
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full min-w-0 resize-none border border-gray-200 px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                  placeholder="Optional short description"
                />
              </div>

              <CategoryCoverField
                value={form.image}
                categoryName={form.name}
                onChange={(image) => setForm((current) => ({ ...current, image }))}
              />

              <div>
                  <label
                    className="block text-xs font-bold uppercase tracking-widest text-gray-500 mb-1"
                    htmlFor="cat-parent"
                  >
                    Parent Category
                  </label>
                  <select
                    id="cat-parent"
                    value={form.parentId}
                    onChange={(e) => setForm((f) => ({ ...f, parentId: e.target.value }))}
                    className="min-h-11 w-full min-w-0 border border-gray-200 px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                  >
                    <option value="">— None (top-level) —</option>
                    {availableParentRows.map(({ category, depth }) => (
                      <option key={category.id} value={category.id}>{`${"— ".repeat(depth)}${category.name}`}</option>
                    ))}
                  </select>
                </div>

              <div>
                <label
                  className="block text-xs font-bold uppercase tracking-widest text-gray-500 mb-1"
                  htmlFor="cat-order"
                >
                  Sort Order
                </label>
                <input
                  id="cat-order"
                  type="number"
                  min="0"
                  value={form.sortOrder}
                  onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))}
                  className="min-h-11 w-full min-w-0 border border-gray-200 px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                />
              </div>

              {/* Homepage section */}
              <div className="border-t pt-4">
                <div className="flex min-h-11 items-center justify-between gap-4">
                  <span className="text-xs font-bold uppercase tracking-widest text-gray-500">
                    Show on Homepage
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={form.showOnHomepage}
                    aria-label="Show category on homepage"
                    onClick={() => setForm((f) => ({ ...f, showOnHomepage: !f.showOnHomepage }))}
                    className={`relative inline-flex h-7 w-12 flex-shrink-0 items-center rounded-full transition-colors ${
                      form.showOnHomepage ? "bg-brand-pink" : "bg-gray-300"
                    }`}
                  >
                    <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                      form.showOnHomepage ? "translate-x-6" : "translate-x-1"
                    }`} />
                  </button>
                </div>

                {form.showOnHomepage && (
                  <div className="mt-3 space-y-3">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-widest text-gray-500 mb-1" htmlFor="hp-order">
                        Homepage Order
                      </label>
                      <input
                        id="hp-order"
                        type="number"
                        min="0"
                        value={form.homepageOrder}
                        onChange={(e) => setForm((f) => ({ ...f, homepageOrder: e.target.value }))}
                        className="min-h-11 w-full min-w-0 border border-gray-200 px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-widest text-gray-500 mb-1" htmlFor="hp-label">
                        Display Label
                      </label>
                      <input
                        id="hp-label"
                        type="text"
                        placeholder={`Shop ${form.name || "Category"}`}
                        value={form.homepageLabel}
                        onChange={(e) => setForm((f) => ({ ...f, homepageLabel: e.target.value }))}
                        className="min-h-11 w-full min-w-0 border border-gray-200 px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                      <p className="text-xs text-gray-400 mt-0.5">Defaults to &quot;Shop [Name]&quot; if empty</p>
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-widest text-gray-500 mb-1" htmlFor="hp-subtitle">
                        Subtitle
                      </label>
                      <input
                        id="hp-subtitle"
                        type="text"
                        placeholder="New arrivals weekly"
                        value={form.homepageSubtitle}
                        onChange={(e) => setForm((f) => ({ ...f, homepageSubtitle: e.target.value }))}
                        className="min-h-11 w-full min-w-0 border border-gray-200 px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

                {error && <p role="alert" className="break-words text-sm text-red-600">{error}</p>}
              </div>

            <DialogFooter className="grid flex-shrink-0 grid-cols-1 gap-2 p-4 sm:flex sm:p-6">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="min-h-11 border border-gray-200 px-4 text-sm font-semibold transition-colors hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-11 bg-brand-black px-5 text-sm font-bold text-white transition-colors hover:bg-gray-800 disabled:opacity-50"
              >
                {submitting ? "Saving…" : editTarget ? "Save Changes" : "Create Category"}
              </button>
            </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {loading ? (
          <div className="overflow-x-auto bg-white border border-gray-200 rounded-sm">
            <div className="p-4 border-b">
              <MuiSkeleton variant="text" width={160} height={20} />
            </div>
            <div className="divide-y">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-4 px-5 py-3">
                  <MuiSkeleton variant="text" width="30%" height={16} />
                  <MuiSkeleton variant="text" width="20%" height={16} />
                  <MuiSkeleton variant="circular" width={24} height={24} sx={{ ml: "auto" }} />
                  <MuiSkeleton variant="circular" width={24} height={24} />
                </div>
              ))}
            </div>
          </div>
        ) : pageError ? (
          <div className="border border-red-200 bg-red-50 p-5 text-sm text-red-700" role="alert">
            <p className="font-semibold">{pageError}</p>
            <button type="button" onClick={retryLoad} className="mt-3 min-h-11 border border-red-300 px-4 font-bold hover:bg-red-100">
              Retry Categories
            </button>
          </div>
        ) : categories.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <p className="font-semibold">No categories yet</p>
            <button type="button" onClick={openAdd} className="mt-4 btn-primary">
              Create your first category
            </button>
          </div>
        ) : (
          <>
          <div className="space-y-3 md:hidden" aria-label="Category management cards">
            {categoryRows.map(({ category: cat, depth, parentName }) => (
              <article key={cat.id} className="admin-long-item min-w-0 border border-gray-200 bg-white p-4">
                <div className="flex items-start gap-3">
                  <div className="relative flex h-16 w-14 flex-shrink-0 items-center justify-center overflow-hidden border border-gray-200 bg-gray-50">
                    {cat.image ? (
                      <Image src={cat.image} alt="" fill sizes="56px" className="object-cover" unoptimized />
                    ) : (
                      <ImageIcon size={18} className="text-gray-300" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-2">
                      {depth > 0 && <ChevronRight size={14} className="mt-1 flex-shrink-0 text-gray-300" aria-hidden="true" />}
                      <div className="min-w-0">
                        <h2 className="break-words text-sm font-bold text-gray-900">{cat.name}</h2>
                        <p className="break-all font-mono text-xs text-gray-500">{cat.slug}</p>
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-gray-500">Cover: {cat.image ? "Uploaded" : "Not set"}</p>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 border-y border-gray-100 py-3 text-xs">
                  <div><dt className="text-gray-400">Parent</dt><dd className="mt-0.5 font-semibold text-gray-700">{parentName ?? "Top-level"}</dd></div>
                  <div><dt className="text-gray-400">Products</dt><dd className="mt-0.5 font-semibold text-gray-700">{cat._count.products}</dd></div>
                  <div>
                    <dt className="text-gray-400">Status</dt>
                    <dd className="mt-1">
                      <button type="button" onClick={() => toggleActive(cat)} className={`min-h-8 px-2 text-xs font-bold ${cat.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                        {cat.isActive ? "Active" : "Hidden"}
                      </button>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-400">Homepage</dt>
                    <dd className="mt-1">
                      <button type="button" onClick={() => toggleHomepage(cat)} className={`inline-flex min-h-8 items-center gap-1 px-2 text-xs font-bold ${cat.showOnHomepage ? "bg-brand-pink/10 text-brand-pink" : "bg-gray-100 text-gray-600"}`}>
                        <Home size={11} aria-hidden="true" />
                        {cat.showOnHomepage ? `On · #${cat.homepageOrder}` : "Off"}
                      </button>
                    </dd>
                  </div>
                </dl>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => openEdit(cat)} className="inline-flex min-h-11 items-center justify-center gap-2 border border-gray-300 px-3 text-sm font-semibold text-gray-700">
                    <Pencil size={14} aria-hidden="true" /> Edit
                  </button>
                  <button type="button" onClick={() => handleDelete(cat)} className="inline-flex min-h-11 items-center justify-center gap-2 border border-red-200 px-3 text-sm font-semibold text-red-700">
                    <Trash2 size={14} aria-hidden="true" /> Delete / Manage
                  </button>
                </div>
              </article>
            ))}
          </div>

          <div className="hidden max-w-full overflow-x-auto overscroll-x-contain border border-gray-200 bg-white md:block">
            <table className="w-full min-w-[52rem] text-sm">
              <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-widest">
                <tr>
                  <th className="text-left px-5 py-3">Name</th>
                  <th className="text-left px-5 py-3">Slug</th>
                  <th className="text-center px-5 py-3">Products</th>
                  <th className="text-center px-5 py-3">Order</th>
                  <th className="text-center px-5 py-3">Homepage</th>
                  <th className="text-center px-5 py-3">Status</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {categoryRows.map(({ category: cat, depth }) => (
                    <tr key={cat.id} className={`border-t border-gray-100 hover:bg-gray-50/50 ${depth > 0 ? "bg-gray-50/30" : ""}`}>
                      <td className={`px-5 py-3 ${depth === 0 ? "font-semibold" : "text-gray-600"}`}>
                        <span className="inline-flex items-center gap-1" style={{ paddingLeft: `${depth}rem` }}>
                          {depth > 0 && <ChevronRight size={12} className="text-gray-300" />}
                          {cat.name}
                        </span>
                        {cat.homepageLabel && (
                          <span className="ml-2 text-[10px] text-gray-400 font-normal">&quot;{cat.homepageLabel}&quot;</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-gray-400 font-mono text-xs">{cat.slug}</td>
                      <td className="px-5 py-3 text-center text-gray-600">{cat._count.products}</td>
                      <td className="px-5 py-3 text-center text-gray-500">{cat.sortOrder}</td>
                      <td className="px-5 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleHomepage(cat)}
                          title={cat.showOnHomepage ? `Homepage order: ${cat.homepageOrder}` : "Click to show on homepage"}
                          className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold cursor-pointer transition-colors ${
                            cat.showOnHomepage
                              ? "bg-brand-pink/10 text-brand-pink hover:bg-brand-pink/20"
                              : "bg-gray-100 text-gray-400 hover:bg-gray-200"
                          }`}
                        >
                          <Home size={9} />
                          {cat.showOnHomepage ? `#${cat.homepageOrder}` : "Off"}
                        </button>
                      </td>
                      <td className="px-5 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleActive(cat)}
                          className={`text-[10px] px-2 py-0.5 rounded-full font-bold cursor-pointer transition-colors ${
                            cat.isActive
                              ? "bg-green-100 text-green-700 hover:bg-green-200"
                              : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                          }`}
                        >
                          {cat.isActive ? "Active" : "Hidden"}
                        </button>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(cat)}
                            className="text-gray-400 hover:text-brand-black transition-colors cursor-pointer"
                            aria-label={`Edit ${cat.name}`}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(cat)}
                            className="text-gray-400 hover:text-red-600 transition-colors cursor-pointer"
                            aria-label={`Delete ${cat.name}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
        {!loading && !pageError && navigationData && (
          <div className="mt-8 min-w-0">
            <StoreNavigationManager initialData={navigationData} />
          </div>
        )}
    </AdminShell>
  );
}
