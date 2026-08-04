"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, ChevronRight, Home } from "lucide-react";
import MuiSkeleton from "@mui/material/Skeleton";
import AdminNav from "@/components/admin/AdminNav";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  sortOrder: number;
  description?: string | null;
  showOnHomepage: boolean;
  homepageOrder: number;
  homepageLabel?: string | null;
  homepageSubtitle?: string | null;
  _count: { products: number };
  children: {
    id: string;
    name: string;
    slug: string;
    isActive: boolean;
    sortOrder: number;
    _count: { products: number };
  }[];
}

interface FormState {
  name: string;
  description: string;
  sortOrder: string;
  parentId: string;
  showOnHomepage: boolean;
  homepageOrder: string;
  homepageLabel: string;
  homepageSubtitle: string;
}

const EMPTY_FORM: FormState = {
  name: "", description: "", sortOrder: "0", parentId: "",
  showOnHomepage: false, homepageOrder: "99", homepageLabel: "", homepageSubtitle: "",
};

export default function AdminCategoriesPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminCategory | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/categories");
    if (res.status === 401) { router.push("/admin/login"); return; }
    const data = await res.json();
    setCategories(data.categories || []);
    setLoading(false);
  }, [router]);

  useEffect(() => { load(); }, [load]);

  function openAdd() {
    setEditTarget(null);
    setForm(EMPTY_FORM);
    setError("");
    setShowForm(true);
  }

  function openEdit(cat: AdminCategory) {
    setEditTarget(cat);
    setForm({
      name: cat.name,
      description: cat.description ?? "",
      sortOrder: String(cat.sortOrder),
      parentId: "",
      showOnHomepage: cat.showOnHomepage,
      homepageOrder: String(cat.homepageOrder),
      homepageLabel: cat.homepageLabel ?? "",
      homepageSubtitle: cat.homepageSubtitle ?? "",
    });
    setError("");
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    const body = {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      sortOrder: parseInt(form.sortOrder, 10) || 0,
      parentId: form.parentId || undefined,
      showOnHomepage: form.showOnHomepage,
      homepageOrder: parseInt(form.homepageOrder, 10) || 99,
      homepageLabel: form.homepageLabel.trim() || undefined,
      homepageSubtitle: form.homepageSubtitle.trim() || undefined,
      ...(editTarget ? { id: editTarget.id } : {}),
    };

    const res = await fetch("/api/admin/categories", {
      method: editTarget ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();

    if (!res.ok) {
      setError(data.error?.formErrors?.[0] ?? data.error ?? "Something went wrong");
    } else {
      setShowForm(false);
      load();
    }
    setSubmitting(false);
  }

  async function toggleActive(cat: AdminCategory) {
    await fetch("/api/admin/categories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: cat.id, isActive: !cat.isActive }),
    });
    load();
  }

  async function toggleHomepage(cat: AdminCategory) {
    await fetch("/api/admin/categories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: cat.id, showOnHomepage: !cat.showOnHomepage }),
    });
    load();
  }

  async function handleDelete(cat: AdminCategory) {
    const label = cat._count.products > 0
      ? `This category has ${cat._count.products} product(s). It will be deactivated instead of deleted. Continue?`
      : `Delete category "${cat.name}"? This cannot be undone.`;
    if (!window.confirm(label)) return;

    const res = await fetch(`/api/admin/categories?id=${cat.id}`, { method: "DELETE" });
    const data = await res.json();
    if (data.deactivated) alert(`"${cat.name}" was deactivated because it has products.`);
    load();
  }

  return (
    <div className="flex min-h-screen">
      <AdminNav />
      <main className="flex-1 p-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-black">Categories</h1>
          <button
            type="button"
            onClick={openAdd}
            className="flex items-center gap-2 bg-brand-black text-white text-sm font-bold px-4 py-2 hover:bg-gray-800 transition-colors cursor-pointer"
          >
            <Plus size={15} />
            Add Category
          </button>
        </div>

        {/* Radix Dialog */}
        <Dialog open={showForm} onOpenChange={setShowForm}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>
                {editTarget ? "Edit Category" : "New Category"}
              </DialogTitle>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="px-6 pb-0 space-y-4">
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
                  className="w-full border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:border-brand-black"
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
                  className="w-full border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:border-brand-black resize-none"
                  placeholder="Optional short description"
                />
              </div>

              {!editTarget && (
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
                    className="w-full border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:border-brand-black"
                  >
                    <option value="">— None (top-level) —</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              )}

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
                  className="w-full border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:border-brand-black"
                />
              </div>

              {/* Homepage section */}
              <div className="border-t pt-4">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs font-bold uppercase tracking-widest text-gray-500">
                    Show on Homepage
                  </span>
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, showOnHomepage: !f.showOnHomepage }))}
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer ${
                      form.showOnHomepage ? "bg-brand-pink" : "bg-gray-300"
                    }`}
                  >
                    <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      form.showOnHomepage ? "translate-x-[18px]" : "translate-x-1"
                    }`} />
                  </button>
                </label>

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
                        className="w-full border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:border-brand-black"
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
                        className="w-full border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:border-brand-black"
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
                        className="w-full border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:border-brand-black"
                      />
                    </div>
                  </div>
                )}
              </div>

              {error && <p className="text-red-600 text-sm">{error}</p>}
            </form>

            <DialogFooter>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 border border-gray-200 text-sm hover:bg-gray-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form=""
                disabled={submitting}
                onClick={handleSubmit}
                className="flex-1 bg-brand-black text-white py-2 text-sm font-bold hover:bg-gray-800 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting ? "Saving…" : editTarget ? "Save Changes" : "Create Category"}
              </button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {loading ? (
          <div className="bg-white border border-gray-200 rounded-sm overflow-hidden">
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
        ) : categories.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <p className="font-semibold">No categories yet</p>
            <button type="button" onClick={openAdd} className="mt-4 btn-primary">
              Create your first category
            </button>
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-sm overflow-hidden">
            <table className="w-full text-sm">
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
                {categories.map((cat) => (
                  <Fragment key={cat.id}>
                    <tr className="border-t border-gray-100 hover:bg-gray-50/50">
                      <td className="px-5 py-3 font-semibold">
                        {cat.name}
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

                    {cat.children.map((child) => (
                      <tr key={child.id} className="border-t border-gray-100 bg-gray-50/30 hover:bg-gray-50">
                        <td className="px-5 py-2.5 text-gray-600">
                          <span className="inline-flex items-center gap-1 pl-4 text-xs">
                            <ChevronRight size={12} className="text-gray-300" />
                            {child.name}
                          </span>
                        </td>
                        <td className="px-5 py-2.5 text-gray-400 font-mono text-xs">{child.slug}</td>
                        <td className="px-5 py-2.5 text-center text-gray-500 text-xs">{child._count.products}</td>
                        <td className="px-5 py-2.5 text-center text-gray-400 text-xs">{child.sortOrder}</td>
                        <td className="px-5 py-2.5 text-center text-gray-300 text-xs">—</td>
                        <td className="px-5 py-2.5 text-center">
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                            child.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                          }`}>
                            {child.isActive ? "Active" : "Hidden"}
                          </span>
                        </td>
                        <td className="px-5 py-2.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openEdit(child as unknown as AdminCategory)}
                              className="text-gray-400 hover:text-brand-black transition-colors cursor-pointer"
                              aria-label={`Edit ${child.name}`}
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(child as unknown as AdminCategory)}
                              className="text-gray-400 hover:text-red-600 transition-colors cursor-pointer"
                              aria-label={`Delete ${child.name}`}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
