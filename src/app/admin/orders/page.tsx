"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AdminNav from "@/components/admin/AdminNav";
import { formatPrice } from "@/lib/utils";
import { Download, ChevronDown, ChevronUp, Truck, StickyNote } from "lucide-react";
import type { Order } from "@/types";

const STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"];

const STATUS_STYLES: Record<string, string> = {
  PENDING:    "text-yellow-700 bg-yellow-100",
  CONFIRMED:  "text-blue-700 bg-blue-100",
  PROCESSING: "text-indigo-700 bg-indigo-100",
  SHIPPED:    "text-purple-700 bg-purple-100",
  DELIVERED:  "text-green-700 bg-green-100",
  CANCELLED:  "text-red-700 bg-red-100",
};

type OrderWithExtras = Order & {
  trackingNumber?: string | null;
  adminNotes?: string | null;
  paymentStatus?: string;
};

export default function AdminOrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<OrderWithExtras[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("");
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingTracking, setEditingTracking] = useState<Record<string, string>>({});
  const [editingNotes, setEditingNotes] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    if (filterStatus) params.set("status", filterStatus);
    params.set("page", String(page));

    fetch(`/api/admin/orders?${params}`)
      .then((r) => {
        if (r.status === 401) { router.push("/admin/login"); return null; }
        return r.json();
      })
      .then((data) => {
        if (data) {
          setOrders(data.orders || []);
          setTotal(data.total || 0);
        }
      })
      .finally(() => setLoading(false));
  }, [filterStatus, page, router]);

  async function updateStatus(id: string, status: string) {
    await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status } : o)));
  }

  async function saveOrderDetails(id: string) {
    setSavingId(id);
    const trackingNumber = editingTracking[id];
    const adminNotes = editingNotes[id];
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, trackingNumber, adminNotes }),
    });
    if (res.ok) {
      setOrders((prev) => prev.map((o) => o.id === id ? { ...o, trackingNumber, adminNotes } : o));
    }
    setSavingId(null);
  }

  function toggleExpand(id: string, order: OrderWithExtras) {
    if (expandedId === id) {
      setExpandedId(null);
    } else {
      setExpandedId(id);
      if (!(id in editingTracking)) {
        setEditingTracking((p) => ({ ...p, [id]: order.trackingNumber ?? "" }));
        setEditingNotes((p) => ({ ...p, [id]: order.adminNotes ?? "" }));
      }
    }
  }

  return (
    <div className="flex min-h-screen">
      <AdminNav />
      <main className="flex-1 p-8 overflow-auto">
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <h1 className="text-2xl font-black">Orders ({total})</h1>
          <div className="flex items-center gap-3">
            <select
              value={filterStatus}
              onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }}
              className="text-sm border border-gray-300 px-3 py-2 focus:outline-none"
            >
              <option value="">All Statuses</option>
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
            <a
              href={`/api/admin/export/orders${filterStatus ? `?status=${filterStatus}` : ""}`}
              className="flex items-center gap-2 border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50 transition-colors"
            >
              <Download size={15} />
              Export CSV
            </a>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-16 bg-gray-100 shimmer rounded" />
            ))}
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-sm overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-widest">
                <tr>
                  <th className="text-left px-4 py-3 w-8"></th>
                  <th className="text-left px-4 py-3">Order #</th>
                  <th className="text-left px-4 py-3">Customer</th>
                  <th className="text-left px-4 py-3">City</th>
                  <th className="text-left px-4 py-3">Payment</th>
                  <th className="text-left px-4 py-3">Total</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-left px-4 py-3">Tracking</th>
                  <th className="text-left px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <>
                    <tr key={o.id} className="border-t border-gray-100 hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <button
                          onClick={() => toggleExpand(o.id, o)}
                          className="text-gray-400 hover:text-brand-black transition-colors"
                        >
                          {expandedId === o.id ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                        </button>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-gray-600">
                        {o.orderNumber}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{o.name}</div>
                        <div className="text-xs text-gray-400">{o.phone}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500">{o.city}</td>
                      <td className="px-4 py-3 text-xs capitalize">{o.paymentMethod?.replace(/-/g, " ")}</td>
                      <td className="px-4 py-3 font-semibold">{formatPrice(o.total)}</td>
                      <td className="px-4 py-3">
                        <select
                          value={o.status}
                          onChange={(e) => updateStatus(o.id, e.target.value)}
                          className={`text-xs font-bold px-2 py-1 rounded-full border-0 cursor-pointer ${
                            STATUS_STYLES[o.status] || "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {STATUSES.map((s) => <option key={s}>{s}</option>)}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500 font-mono">
                        {o.trackingNumber || <span className="text-gray-300 italic">—</span>}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-400">
                        {new Date(o.createdAt).toLocaleDateString("en-GH")}
                      </td>
                    </tr>

                    {/* Expanded row: tracking + notes */}
                    {expandedId === o.id && (
                      <tr key={`${o.id}-expand`} className="border-t border-gray-100 bg-gray-50">
                        <td />
                        <td colSpan={8} className="px-4 py-4">
                          <div className="grid sm:grid-cols-2 gap-4 max-w-2xl">
                            <div>
                              <label className="block text-xs font-bold uppercase tracking-widest mb-1 flex items-center gap-1">
                                <Truck size={12} /> Tracking Number
                              </label>
                              <input
                                type="text"
                                value={editingTracking[o.id] ?? ""}
                                onChange={(e) => setEditingTracking((p) => ({ ...p, [o.id]: e.target.value }))}
                                placeholder="GH-POST-123456"
                                className="w-full border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:border-brand-black font-mono"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-bold uppercase tracking-widest mb-1 flex items-center gap-1">
                                <StickyNote size={12} /> Admin Notes
                              </label>
                              <input
                                type="text"
                                value={editingNotes[o.id] ?? ""}
                                onChange={(e) => setEditingNotes((p) => ({ ...p, [o.id]: e.target.value }))}
                                placeholder="Internal notes (not shown to customer)"
                                className="w-full border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:border-brand-black"
                              />
                            </div>
                          </div>
                          <div className="mt-3 flex items-center gap-3">
                            <button
                              onClick={() => saveOrderDetails(o.id)}
                              disabled={savingId === o.id}
                              className="btn-primary text-xs px-5 py-2 disabled:opacity-60"
                            >
                              {savingId === o.id ? "Saving…" : "Save Details"}
                            </button>
                            <a
                              href={`/track/${o.orderNumber}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-blue-600 hover:underline"
                            >
                              View tracking page →
                            </a>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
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
                className={`px-3 py-1.5 text-sm border ${
                  page === i + 1 ? "bg-brand-black text-white border-brand-black" : "border-gray-300"
                }`}
              >
                {i + 1}
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
