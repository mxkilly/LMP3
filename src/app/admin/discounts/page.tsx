"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";

interface Coupon {
  id: string;
  code: string;
  description?: string | null;
  type: string;
  value: number;
  minOrder?: number | null;
  maxUses?: number | null;
  usedCount: number;
  isActive: boolean;
  expiresAt?: string | null;
}

export default function AdminDiscountsPage() {
  const router = useRouter();
  const [coupons, setCoupons]   = useState<Coupon[]>([]);
  const [loading, setLoading]   = useState(true);
  const [form, setForm]         = useState({ code: "", type: "PERCENTAGE", value: "10", description: "" });
  const [saving, setSaving]     = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/coupons")
      .then((r) => {
        if (r.status === 401) { router.push("/admin/login"); return null; }
        return r.json();
      })
      .then((data) => { if (data) setCoupons(data.coupons || []); })
      .finally(() => setLoading(false));
  }, [router]);

  async function createCoupon(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, value: parseFloat(form.value) }),
    });
    const data = await res.json();
    if (data.coupon) setCoupons((prev) => [data.coupon, ...prev]);
    setForm({ code: "", type: "PERCENTAGE", value: "10", description: "" });
    setSaving(false);
  }

  async function toggleActive(c: Coupon) {
    setTogglingId(c.id);
    const res = await fetch(`/api/admin/coupons/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    const data = await res.json();
    if (data.coupon) {
      setCoupons((prev) => prev.map((x) => (x.id === c.id ? data.coupon : x)));
    }
    setTogglingId(null);
  }

  async function deleteCoupon(id: string) {
    if (!confirm("Delete this coupon?")) return;
    const res = await fetch(`/api/admin/coupons/${id}`, { method: "DELETE" });
    if (res.ok) setCoupons((prev) => prev.filter((c) => c.id !== id));
  }

  return (
    <AdminShell>
        <h1 className="text-2xl font-black mb-6">Discounts &amp; Coupons</h1>

        {/* Create form */}
        <div className="bg-white border border-gray-200 p-5 mb-6 rounded-sm">
          <h2 className="font-bold text-sm uppercase tracking-widest mb-4">New Coupon</h2>
          <form onSubmit={createCoupon} className="flex flex-wrap gap-3 items-end">
            <div className="w-full sm:w-auto">
              <label className="block text-xs font-semibold mb-1">Code</label>
              <input
                required type="text" className="input-field w-full uppercase sm:w-36"
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                placeholder="SAVE20"
              />
            </div>
            <div className="w-full sm:w-auto">
              <label className="block text-xs font-semibold mb-1">Type</label>
              <select
                className="input-field w-full sm:w-36"
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              >
                <option value="PERCENTAGE">Percentage %</option>
                <option value="FIXED">Fixed GHS</option>
              </select>
            </div>
            <div className="w-full sm:w-auto">
              <label className="block text-xs font-semibold mb-1">Value</label>
              <input
                required type="number" min="1" className="input-field w-full sm:w-24"
                value={form.value}
                onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))}
              />
            </div>
            <div className="w-full sm:w-auto">
              <label className="block text-xs font-semibold mb-1">Description</label>
              <input
                type="text" className="input-field w-full sm:w-48"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Optional"
              />
            </div>
            <button type="submit" disabled={saving} className="btn-primary w-full px-5 py-3 sm:w-auto">
              {saving ? "Creating..." : "Create"}
            </button>
          </form>
        </div>

        {/* Coupons table */}
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-12 bg-gray-100 shimmer" />
            ))}
          </div>
        ) : (
          <div className="max-w-full overflow-x-auto rounded-sm border border-gray-200 bg-white">
            <table className="w-full min-w-[44rem] text-sm">
              <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-widest">
                <tr>
                  <th className="text-left px-4 py-3">Code</th>
                  <th className="text-left px-4 py-3">Type</th>
                  <th className="text-left px-4 py-3">Value</th>
                  <th className="text-left px-4 py-3">Min Order</th>
                  <th className="text-left px-4 py-3">Used</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-left px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {coupons.map((c) => (
                  <tr key={c.id} className={`border-t border-gray-100 ${!c.isActive ? "opacity-60" : ""}`}>
                    <td className="px-4 py-3 font-mono font-bold">{c.code}</td>
                    <td className="px-4 py-3 text-gray-500 capitalize">{c.type.toLowerCase()}</td>
                    <td className="px-4 py-3 font-semibold">
                      {c.type === "PERCENTAGE" ? `${c.value}%` : `GH₵${c.value}`}
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {c.minOrder ? `GH₵${c.minOrder}` : "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {c.usedCount}{c.maxUses ? ` / ${c.maxUses}` : ""}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={togglingId === c.id}
                        onClick={() => toggleActive(c)}
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold border cursor-pointer transition-colors ${
                          c.isActive
                            ? "bg-green-100 text-green-700 border-green-200 hover:bg-green-200"
                            : "bg-gray-100 text-gray-500 border-gray-200 hover:bg-gray-200"
                        }`}
                      >
                        {c.isActive ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => deleteCoupon(c.id)}
                        className="text-gray-300 hover:text-red-500 transition-colors cursor-pointer"
                        aria-label="Delete coupon"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
                {coupons.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-gray-400">
                      No coupons yet
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
    </AdminShell>
  );
}
