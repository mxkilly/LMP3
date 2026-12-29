"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Plus, Trash2, Eye, EyeOff, Star, Pencil, Download, Upload, CheckCircle, AlertCircle } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import { formatPrice } from "@/lib/utils";

interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  comparePrice?: number | null;
  isActive: boolean;
  isNew: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  category: { name: string };
  images: { url: string }[];
  variants: { stock: number }[];
  createdAt: string;
}

export default function AdminProductsPage() {
  const router = useRouter();
  const [products, setProducts]     = useState<AdminProduct[]>([]);
  const [total, setTotal]           = useState(0);
  const [loading, setLoading]       = useState(true);
  const [page, setPage]             = useState(1);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [importing, setImporting]   = useState(false);
  const [importResult, setImportResult] = useState<{ ok: boolean; summary: string; errors: string[] } | null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const [selected, setSelected]   = useState<Set<string>>(new Set());
  const [bulkMsg, setBulkMsg]     = useState<string | null>(null);
  const [bulkLoading, setBulkLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    fetch(`/api/admin/products?page=${page}`)
      .then((r) => {
        if (r.status === 401) { router.push("/admin/login"); return null; }
        return r.json();
      })
      .then((data) => {
        if (data) {
          setProducts(data.products || []);
          setTotal(data.total || 0);
        }
      })
      .finally(() => setLoading(false));
  }, [page, router]);

  useEffect(() => { load(); }, [load]);

  const totalStock = (p: AdminProduct) =>
    p.variants.reduce((s, v) => s + v.stock, 0);

  async function toggleField(id: string, field: "isActive" | "isFeatured" | "isTrending", current: boolean) {
    setTogglingId(id);
    try {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: !current }),
      });
      if (res.ok) {
        setProducts((prev) =>
          prev.map((p) => (p.id === id ? { ...p, [field]: !current } : p))
        );
      }
    } finally {
      setTogglingId(null);
    }
  }

  async function deleteProduct(id: string) {
    if (!confirm("Delete this product? If it has order history it will be deactivated instead.")) return;
    const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (data.success) {
      if (data.softDeleted) {
        setProducts((prev) =>
          prev.map((p) => (p.id === id ? { ...p, isActive: false } : p))
        );
      } else {
        setProducts((prev) => prev.filter((p) => p.id !== id));
        setTotal((t) => t - 1);
      }
    }
    setDeletingId(null);
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selected.size === products.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(products.map((p) => p.id)));
    }
  }

  async function handleBulkAction(action: "activate" | "deactivate" | "delete") {
    if (selected.size === 0) return;
    const label = action === "delete" ? "Delete" : action === "activate" ? "Activate" : "Deactivate";
    if (action === "delete" && !confirm(`${label} ${selected.size} selected product(s)?`)) return;
    setBulkLoading(true);
    setBulkMsg(null);
    try {
      const res = await fetch("/api/admin/bulk-products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [...selected], action }),
      });
      const data = await res.json();
      setBulkMsg(data.message);
      setSelected(new Set());
      load();
    } finally {
      setBulkLoading(false);
    }
  }

  async function handleCsvImport(file: File) {
    setImporting(true);
    setImportResult(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/admin/import/products", { method: "POST", body: form });
      const data = await res.json();
      setImportResult({ ok: res.ok, summary: data.summary || data.error, errors: data.errors || [] });
      if (res.ok) load();
    } catch {
      setImportResult({ ok: false, summary: "Import failed — network error", errors: [] });
    } finally {
      setImporting(false);
      if (importRef.current) importRef.current.value = "";
    }
  }

  return (
    <AdminShell>
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <h1 className="text-2xl font-black">Products ({total})</h1>
          <div className="flex items-center gap-3 flex-wrap">
            <input
              ref={importRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleCsvImport(f); }}
            />
            <button
              onClick={() => importRef.current?.click()}
              disabled={importing}
              className="flex items-center gap-2 border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50 transition-colors disabled:opacity-60"
            >
              <Upload size={15} />
              {importing ? "Importing…" : "Import CSV"}
            </button>
            <a
              href="/api/admin/export/products"
              className="flex items-center gap-2 border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50 transition-colors"
            >
              <Download size={15} />
              Export CSV
            </a>
            <button
              onClick={() => router.push("/admin/products/new")}
              className="btn-primary flex items-center gap-2 text-sm px-4 py-2.5"
            >
              <Plus size={16} />
              Add Product
            </button>
          </div>
        </div>

        {/* Import result */}
        {importResult && (
          <div className={`flex items-start gap-3 p-3 mb-4 border text-sm ${importResult.ok ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}`}>
            {importResult.ok
              ? <CheckCircle size={16} className="text-green-600 flex-shrink-0 mt-0.5" />
              : <AlertCircle size={16} className="text-red-500 flex-shrink-0 mt-0.5" />}
            <div className="flex-1 min-w-0">
              <p className={`font-semibold ${importResult.ok ? "text-green-800" : "text-red-700"}`}>{importResult.summary}</p>
              {importResult.errors.length > 0 && (
                <ul className="mt-1 text-xs text-red-600 space-y-0.5 max-h-24 overflow-y-auto">
                  {importResult.errors.map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              )}
              {importResult.ok && (
                <p className="text-xs text-green-600 mt-0.5">
                  CSV format: Name, Price, Category, Compare Price, Description, Tags, Fabric, Care Guide, Active, Featured, New, Trending, Image 1, Image 2, Image 3, Variants (size:color:stock:sku|…)
                </p>
              )}
            </div>
            <button onClick={() => setImportResult(null)} className="text-gray-400 hover:text-gray-600 flex-shrink-0">×</button>
          </div>
        )}

        {/* Bulk actions toolbar */}
        {selected.size > 0 && (
          <div className="flex items-center gap-3 bg-brand-black text-white px-4 py-2.5 mb-2 flex-wrap">
            <span className="text-sm font-semibold">{selected.size} selected</span>
            <div className="flex gap-2 ml-auto flex-wrap">
              <button
                type="button"
                disabled={bulkLoading}
                onClick={() => handleBulkAction("activate")}
                className="text-xs px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white font-semibold disabled:opacity-60 cursor-pointer"
              >
                Activate
              </button>
              <button
                type="button"
                disabled={bulkLoading}
                onClick={() => handleBulkAction("deactivate")}
                className="text-xs px-3 py-1.5 bg-gray-500 hover:bg-gray-600 text-white font-semibold disabled:opacity-60 cursor-pointer"
              >
                Deactivate
              </button>
              <button
                type="button"
                disabled={bulkLoading}
                onClick={() => handleBulkAction("delete")}
                className="text-xs px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white font-semibold disabled:opacity-60 cursor-pointer"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => setSelected(new Set())}
                className="text-xs px-3 py-1.5 border border-white/30 hover:border-white text-white font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {bulkMsg && (
          <div className="flex items-center gap-2 px-3 py-2 mb-2 bg-green-50 border border-green-200 text-sm text-green-800">
            <CheckCircle size={14} className="text-green-600" />
            {bulkMsg}
            <button onClick={() => setBulkMsg(null)} className="ml-auto text-gray-400 hover:text-gray-600 cursor-pointer">×</button>
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-16 bg-gray-100 shimmer rounded" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <p className="text-lg font-semibold">No products yet</p>
            <p className="text-sm mt-1">Click &ldquo;Add Product&rdquo; to create your first listing.</p>
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-sm overflow-x-auto">
            <table className="w-full min-w-[64rem] text-sm">
              <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-widest">
                <tr>
                  <th className="px-4 py-3 w-10">
                    <input
                      type="checkbox"
                      checked={selected.size === products.length && products.length > 0}
                      onChange={toggleSelectAll}
                      className="cursor-pointer accent-brand-black"
                      title="Select all"
                    />
                  </th>
                  <th className="text-left px-4 py-3 w-12" />
                  <th className="text-left px-4 py-3">Product</th>
                  <th className="text-left px-4 py-3">Category</th>
                  <th className="text-left px-4 py-3">Price</th>
                  <th className="text-left px-4 py-3">Stock</th>
                  <th className="text-left px-4 py-3">Flags</th>
                  <th className="text-left px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const stock = totalStock(p);
                  const busy = togglingId === p.id;
                  const isSelected = selected.has(p.id);
                  return (
                    <tr
                      key={p.id}
                      className={`border-t border-gray-100 hover:bg-gray-50 ${!p.isActive ? "opacity-50" : ""} ${isSelected ? "bg-blue-50" : ""}`}
                    >
                      <td className="px-4 py-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(p.id)}
                          className="cursor-pointer accent-brand-black"
                        />
                      </td>
                      <td className="px-4 py-2">
                        {p.images[0] && (
                          <div className="relative w-10 h-12 bg-gray-100 overflow-hidden">
                            <Image
                              src={p.images[0].url}
                              alt={p.name}
                              fill
                              className="object-cover"
                              sizes="40px"
                            />
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <a
                          href={`/product/${p.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium hover:text-brand-pink transition-colors"
                        >
                          {p.name}
                        </a>
                        <p className="text-xs text-gray-400">{p.slug}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500">
                        {p.category.name}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold">{formatPrice(p.price)}</p>
                        {p.comparePrice && (
                          <p className="text-xs text-gray-400 line-through">
                            {formatPrice(p.comparePrice)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`font-semibold text-xs ${
                            stock === 0
                              ? "text-red-600"
                              : stock <= 5
                              ? "text-yellow-600"
                              : "text-green-600"
                          }`}
                        >
                          {stock} units
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1.5 flex-wrap items-center">
                          {/* Active toggle */}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => toggleField(p.id, "isActive", p.isActive)}
                            title={p.isActive ? "Deactivate" : "Activate"}
                            className={`flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full font-bold border transition-colors cursor-pointer ${
                              p.isActive
                                ? "bg-green-100 text-green-700 border-green-200 hover:bg-green-200"
                                : "bg-gray-100 text-gray-500 border-gray-200 hover:bg-gray-200"
                            }`}
                          >
                            {p.isActive ? <Eye size={9} /> : <EyeOff size={9} />}
                            {p.isActive ? "Live" : "Draft"}
                          </button>
                          {/* Featured toggle */}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => toggleField(p.id, "isFeatured", p.isFeatured)}
                            title={p.isFeatured ? "Remove from featured" : "Mark as featured"}
                            className={`flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full font-bold border transition-colors cursor-pointer ${
                              p.isFeatured
                                ? "bg-yellow-100 text-yellow-700 border-yellow-200 hover:bg-yellow-200"
                                : "bg-gray-100 text-gray-400 border-gray-200 hover:bg-yellow-50 hover:text-yellow-600"
                            }`}
                          >
                            <Star size={9} />
                            {p.isFeatured ? "Featured" : "Feature"}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2 items-center">
                          <button
                            type="button"
                            onClick={() => router.push(`/admin/products/${p.id}/edit`)}
                            className="text-gray-400 hover:text-brand-black transition-colors cursor-pointer"
                            aria-label="Edit product"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingId(p.id)}
                            className="text-gray-300 hover:text-red-500 transition-colors cursor-pointer"
                            aria-label="Delete product"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {total > 20 && (
          <div className="flex gap-2 mt-4">
            {Array.from({ length: Math.ceil(total / 20) }).map((_, i) => (
              <button
                key={i}
                onClick={() => setPage(i + 1)}
                className={`px-3 py-1.5 text-sm border cursor-pointer ${
                  page === i + 1
                    ? "bg-brand-black text-white border-brand-black"
                    : "border-gray-300 hover:border-gray-500"
                }`}
              >
                {i + 1}
              </button>
            ))}
          </div>
        )}

      {/* Delete confirmation modal */}
      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-sm bg-white p-5 shadow-2xl sm:p-6">
            <h2 className="font-black text-lg mb-2">Delete Product?</h2>
            <p className="text-sm text-gray-500 mb-6">
              Products with order history will be deactivated instead of permanently removed.
            </p>
            <div className="flex flex-col gap-3 min-[360px]:flex-row">
              <button
                type="button"
                onClick={() => deleteProduct(deletingId)}
                className="btn-primary btn-no-fill bg-red-600 hover:bg-red-700 text-sm px-5 py-2.5 flex-1"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="btn-outline text-sm px-5 py-2.5 flex-1"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
